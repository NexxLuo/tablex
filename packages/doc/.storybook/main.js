import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import remarkGfm from "remark-gfm";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { generateDocsSearchIndex } = require("./generate-docs-search-index.js");

// 启动/构建时自动生成 MDX 全文搜索索引（输出到 public/docs-search-index.json）
generateDocsSearchIndex();

const packagesDir = path.resolve(__dirname, "../..");

/**
 * tablex Storybook 11 配置
 * - tablex / react-base-datagrid 直接重定向到 monorepo 源码，改源码即时生效，无需先 build
 * - 源码为 .js 内含 JSX，通过 esbuild loader + transform 插件按 jsx 编译
 * - react 去重：避免 monorepo 多路径解析出双 React 实例导致 hooks 报错
 */
export default {
  framework: {
    name: "@storybook/react-vite",
    options: {
      // 关闭 StrictMode：dev 下组件双渲染会显著拖慢滚动期间的行更新
      strictMode: false,
    },
  },

  stories: ["../src/stories/**/*.stories.@(js|jsx|ts|tsx)", "../src/stories/**/*.mdx"],

  storySorts: [
    {
      includeNames: true,
      order: [
        "开始",
        ["简介", "属性", "API方法"],
        "基础用法",
        "行选择",
        "编辑",
        "更多用法",
        "自定义组件",
        "拖动表格",
        ["属性", "*"],
        "配置记忆",
        "实时预览",
        "性能测试场",
        ["*", "编辑性能"],
        "测试示例",
      ],
    },
  ],

  addons: [
    {
      name: "@storybook/addon-docs",
      options: {
        mdxPluginOptions: {
          mdxCompileOptions: {
            remarkPlugins: [remarkGfm],
          },
        },
      },
    },
  ],

  staticDirs: ["../public"],

  viteFinal: async (config) => {
    config.resolve = config.resolve || {};

    const existingAliases = Array.isArray(config.resolve.alias)
      ? config.resolve.alias
      : Object.entries(config.resolve.alias || {}).map(([find, replacement]) => ({
          find,
          replacement,
        }));

    const antdRoot = path.dirname(require.resolve("antd/package.json"));

    config.resolve.alias = [
      ...existingAliases,
      // antd@3 统一解析到 lib/（纯 CJS），与 tablex 内部 antd/lib/* 共享同一份模块，
      // 避免 antd/es/icon 下 import * as allIcons 在 Rollup 中多出 enumerable default 导致
      // "Unknown theme type: undefined, name: undefined"
      { find: /^antd$/, replacement: path.join(antdRoot, "lib/index.js") },
      { find: /^antd\/es\/(.*)$/, replacement: path.join(antdRoot, "lib/$1") },
      // monorepo 源码直连
      { find: /^tablex$/, replacement: path.join(packagesDir, "tablex/src") },
      { find: /^tablex\/lib$/, replacement: path.join(packagesDir, "tablex/src") },
      {
        find: /^react-base-datagrid$/,
        replacement: path.join(packagesDir, "react-base-datagrid/src"),
      },
      {
        find: /^react-base-datagrid\/lib$/,
        replacement: path.join(packagesDir, "react-base-datagrid/src"),
      },
      // lib 子路径(如 lib/signal)同样重定向到 src，供 tablex 源码跨包引用
      {
        find: /^react-base-datagrid\/lib\//,
        replacement: path.join(packagesDir, "react-base-datagrid/src/") + "",
      },
    ];

    config.resolve.dedupe = [
      ...(config.resolve.dedupe || []),
      "react",
      "react-dom",
    ];

    // 让 Vite 依赖预扫描能解析 monorepo 源码中的 .js 内含 JSX
    config.optimizeDeps = config.optimizeDeps || {};
    config.optimizeDeps.esbuildOptions = {
      ...(config.optimizeDeps.esbuildOptions || {}),
      loader: {
        ...(config.optimizeDeps.esbuildOptions?.loader || {}),
        ".js": "jsx",
      },
    };

    // antd@3 及其 rc-* 生态的 es/ 目录是"ESM 混入 require()"的产物，
    // rollup 的 commonjs 插件无法转换 ESM 中的 require，也会在命名空间导入时产生非法 default。
    // 根治：将全部 antd / rc-* 的 /es/ 路径解析重定向到 /lib/（纯 CJS）
    config.plugins = [
      ...(config.plugins || []),
      {
        name: "force-antd-cjs-lib",
        enforce: "pre",
        async resolveId(source, importer, options) {
          if (
            importer &&
            !source.startsWith("\0") &&
            (source.includes("rc-") || source.includes("antd") || importer.includes("/node_modules/rc-") || importer.includes("/node_modules/antd/"))
          ) {
            const resolved = await this.resolve(source, importer, {
              ...options,
              skipSelf: true,
            });
            if (resolved && !resolved.external) {
              const m = resolved.id.match(
                /^(.*node_modules\/(?:antd|rc-[a-z0-9-]+))\/es\/(.+\.js)$/
              );
              if (m) {
                const libPath = `${m[1]}/lib/${m[2]}`;
                if (fs.existsSync(libPath)) {
                  return libPath;
                }
              }
            }
          }
          return null;
        },
        transform(code, id) {
          const m = id.match(
            /^(.*node_modules\/(?:antd|rc-[a-z0-9-]+))\/es\/(.+\.js)$/
          );
          if (!m) return null;
          const libPath = `${m[1]}/lib/${m[2]}`;
          if (fs.existsSync(libPath)) {
            return { code: fs.readFileSync(libPath, "utf8"), map: null };
          }
          return null;
        },
      },
    ];

    // 源码 .js 文件内含 JSX（vite 默认只对 .jsx/.tsx 启用 jsx loader）
    const esbuild = require("esbuild");
    config.plugins = [
      ...(config.plugins || []),
      {
        name: "sync-docs-search-index",
        handleHotUpdate({ file }) {
          if (file.endsWith(".mdx")) {
            generateDocsSearchIndex();
          }
        },
      },
      {
        name: "jsx-in-js-for-source",
        enforce: "pre",
        transform(code, id) {
          if (
            id.endsWith(".js") &&
            !id.includes("node_modules") &&
            (id.includes("/tablex/src/") || id.includes("/react-base-datagrid/src/"))
          ) {
            const result = esbuild.transformSync(code, {
              loader: "jsx",
              jsx: "automatic",
              format: "esm",
              sourcemap: true,
            });
            return { code: result.code, map: result.map };
          }
        },
      },
    ];

    return config;
  },
};
