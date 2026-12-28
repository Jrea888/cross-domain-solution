const express = require("express");
const path = require("path");
const { createProxyMiddleware } = require("http-proxy-middleware");

const app = express();

// 代理到这个服务器时，最终还是通过部署到同一个服务器中的静态资源访问来实现跨域访问
app.use(express.static(path.resolve(__dirname, "../client")));

// 匹配 /api 开头的请求 配置代理中间件
app.use(
    "/api",
    createProxyMiddleware({
        target: "http://localhost:8000",
        changeOrigin: true,
        pathRewrite: {
            "^/api": "",
        },
    }),
);

app.listen(9000, () => {
    console.log("express proxy server is running at port 9000");
});
