const Koa = require("koa");
const path = require("path");
const KoaRouter = require("@koa/router");
const koaStatic = require("koa-static");

const app = new Koa();
// 静态资源和API服务器部署在同一个服务器中 前端也使用 http://localhost:8000 访问 + /user/list
app.use(koaStatic(path.resolve(__dirname, "../client")));

// 允许其他源访问，开启CORS
// app.use(async (ctx, next) => {
//     ctx.set("Access-Control-Allow-Origin", "*");
//     ctx.set(
//         "Access-Control-Allow-Headers",
//         "Accept,Accept-Encoding,Accept-Language,Connection,Content-Length,Content-Type,Host,Origin,Referer,User-Agent",
//     );
//     ctx.set("Access-Control-Allow-Credentials", true);
//     ctx.set(
//         "Access-Control-Allow-Methods",
//         "PUT, POST, GET, PATCH, DELETE, OPTIONS",
//     );

//     if (ctx.method === "OPTIONS") {
//         ctx.status = 204;
//         return;
//     } else {
//         await next();
//     }

//     return next();
// });

const userRouter = new KoaRouter({ prefix: "/user" });
app.use(userRouter.routes());
app.use(userRouter.allowedMethods());

userRouter.get("/list", (ctx) => {
    ctx.body = {
        code: 200,
        msg: "success",
        data: {
            list: [
                {
                    id: 1,
                    name: "张三",
                    age: 20,
                },
                {
                    id: 2,
                    name: "李四",
                    age: 21,
                },
            ],
        },
    };
});

app.listen(8000, () => {
    console.log("server is running at port 8000");
});
