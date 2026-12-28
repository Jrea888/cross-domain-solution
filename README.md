# cross-domain-solution

一个基于 Node.js 的跨域问题学习项目：用 Koa 提供用户列表接口和静态页面，再通过四份客户端页面演示解决浏览器跨域访问的四种方案。

## 一、项目做了哪些事情

1. **提供后端接口和静态服务**（`src/app.js`）
   - 使用 Koa 在 `8000` 端口启动服务。
   - 使用 `koa-static` 把 `client` 目录作为静态资源目录，因此可以通过 `http://localhost:8000` 访问 `client` 下的文件。
   - 使用 `@koa/router` 注册 `GET /user/list`，返回一份写死的用户列表数据。
   - 预留了一段基于 Koa 中间件的 CORS 跨域配置（当前默认被注释）。

2. **用四份 HTML 分别演示四种访问方式**（`client` 目录）

   | 页面 | 演示的思路 |
   | --- | --- |
   | `01.index(部署在同一个服务器中).html` | 页面和接口都由 `8000` 端口提供，使用相对路径 `/user/list`，从源头做到同源 |
   | `02.index(通过配置CORS).html` | 页面由 Live Server 在 `5500` 端口提供，直接向 `http://localhost:8000/user/list` 发起跨域请求，由后端返回 CORS 响应头授权 |
   | `03.index(通过Node代理的方式).html` | 页面由代理服务器在 `9000` 端口提供，浏览器只请求 `http://localhost:9000/api/user/list`，再由 Node 代理转发到 `8000` 端口的真实接口 |
   | `04.index(通过Nginx代理的方式).html` | 页面和请求都走 `http://localhost`（Nginx 的 `80` 端口）；浏览器请求 `http://localhost/user/list`，由 Nginx 反向代理到 `8000` 端口的真实接口 |

   四份页面均同时使用 **XMLHttpRequest** 和 **fetch** 两种浏览器原生请求方式调用同一个用户列表接口，没有前端框架、没有页面 UI，请求结果输出到浏览器开发者工具的 Console。

3. **提供一个 Node 代理服务**（`proxy/index.js`）
   - 使用 Express 在 `9000` 端口启动服务，并同样托管 `client` 目录。
   - 使用 `http-proxy-middleware` 把以 `/api` 开头的请求代理到 `http://localhost:8000`。
   - 通过 `pathRewrite` 去掉 `/api` 前缀，因此浏览器请求 `/api/user/list`，后端收到的仍是 `/user/list`。

4. **提供一个 Nginx 代理示例页面**（`client/04.index(通过Nginx代理的方式).html`）
   - 页面实际请求的是 `http://localhost/user/list`，预期由监听本机 `80` 端口的 Nginx 接收并转发到 `http://localhost:8000/user/list`。
   - 仓库目前只包含这份客户端页面，**没有附带 Nginx 配置文件**；要运行方案四，需要本机另行安装 Nginx 并配置反向代理，参考配置见“运行与观察”。

5. **接口返回的演示数据**

   ```json
   {
     "code": 200,
     "msg": "success",
     "data": {
       "list": [
         { "id": 1, "name": "张三", "age": 20 },
         { "id": 2, "name": "李四", "age": 21 }
       ]
     }
   }
   ```

## 二、要解决什么问题

浏览器的**同源策略**要求页面的协议、主机、端口三者都与请求地址完全一致，才算同源。三者只要有一项不同，就是跨域，例如：

- 页面：`http://localhost:5500/...`，接口：`http://localhost:8000/user/list`（**端口不同**）。
- 页面：`http://localhost:8000/...`，接口：`http://127.0.0.1:8000/user/list`（**主机名不同**）。

前端开发时，页面和 API 经常不在同一个端口或服务器上。浏览器可以发出请求，服务端也可能已经处理并返回了数据，但只要响应缺少允许跨域的依据，浏览器就不会把响应交给前端 JavaScript 读取，控制台会出现 CORS 报错。

本项目用同一个用户列表接口，对比四种解决思路：

1. **同源部署**：把页面和接口放到同一个源下，根本不产生跨域。
2. **CORS**：仍然跨域请求，但后端通过响应头明确告诉浏览器“允许这个源访问”。
3. **Node 代理**：从浏览器的角度看请求始终发往自己的源（`9000`），再由同源的 Node 服务转发到真实后端（`8000`），从而绕开浏览器的跨域限制。
4. **Nginx 反向代理**：把 Node 代理中的转发层换成 Nginx。页面和请求都从 Nginx 的 `http://localhost`（`80` 端口）访问，Nginx 再把 `/user/list` 转发到 `8000` 端口的 Koa；对浏览器来说同样是同源请求。

## 三、四种方案详解

### 方案一：部署在同一个服务器（同源）

- **页面源**：`http://localhost:8000`
- **请求地址**：`/user/list`，等价于 `http://localhost:8000/user/list`
- **实现**：`src/app.js` 中通过 `koaStatic` 提供页面，通过 `userRouter` 提供接口，两者由同一个 Koa 服务、同一个端口提供。
- **为什么没有跨域**：页面和接口的协议、主机、端口完全一致，请求是普通的同源请求，不需要 CORS 响应头。
- **请求链路**：

  ```text
  浏览器打开 http://localhost:8000/01.index(...).html
    → GET /user/list
    → Koa（8000）返回 JSON
    → 页面脚本读取响应
  ```

### 方案二：配置 CORS（跨域资源共享）

- **页面源**：由 VS Code Live Server 提供的 `http://localhost:5500`
- **请求地址**：`http://localhost:8000/user/list`（与页面不同源）
- **实现**：在 `src/app.js` 中通过 Koa 中间件设置：

  | 响应头 | 作用 |
  | --- | --- |
  | `Access-Control-Allow-Origin` | 声明允许哪些源访问，示例中为 `*`，即任意源 |
  | `Access-Control-Allow-Methods` | 声明允许的 HTTP 方法 |
  | `Access-Control-Allow-Headers` | 声明允许请求携带的请求头 |
  | `Access-Control-Allow-Credentials` | 声明是否允许携带凭据 |

  对于 `OPTIONS` 预检请求，中间件直接返回 `204`；其他请求则交给后续路由处理。
- **为什么能解决**：浏览器看到响应里带有允许当前源的 CORS 响应头后，才会把响应数据交给前端代码。跨域的判定和放行发生在浏览器侧，真正的用户列表仍由 `8000` 端口的 Koa 提供。
- **请求链路**：

  ```text
  浏览器打开 http://localhost:5500/02.index(...).html
    → GET http://localhost:8000/user/list（跨域，Origin: http://localhost:5500）
    → Koa（8000）处理路由并返回 Access-Control-Allow-* 响应头
    → 浏览器校验响应头通过
    → 页面脚本读取 JSON
  ```

> 当前仓库中 CORS 中间件整段被注释，需要先处理“注意事项”中的问题再启用，方案二才是可运行状态。

### 方案三：通过 Node 服务代理

- **页面源**：`http://localhost:9000`（Express 代理服务同时托管了 `client` 静态页面）
- **浏览器请求地址**：`http://localhost:9000/api/user/list`
- **真实接口地址**：`http://localhost:8000/user/list`
- **实现**（`proxy/index.js`）：

  ```js
  app.use(
      "/api",
      createProxyMiddleware({
          target: "http://localhost:8000",
          changeOrigin: true,
          pathRewrite: { "^/api": "" },
      }),
  );
  ```

  - `/api`：只有以该前缀开头的请求才会进入代理中间件。
  - `target`：代理转发到的真实后端地址。
  - `changeOrigin: true`：把转发请求的 Host 改为目标服务的主机。
  - `pathRewrite`：把路径开头的 `/api` 重写为空，`/api/user/list` 转发后变成 `/user/list`，正好匹配 Koa 的路由。
- **为什么能解决**：浏览器只看到页面和请求都位于 `http://localhost:9000`，属于同源请求，不会触发跨域校验。Express 与 Koa 之间是服务器到服务器的转发，不受浏览器同源策略约束，所以 Koa 端不需要开启 CORS。
- **请求链路**：

  ```text
  浏览器打开 http://localhost:9000/03.index(...).html
    → GET http://localhost:9000/api/user/list（浏览器视角为同源）
    → Express（9000）匹配 /api 并代理转发
    → pathRewrite 去掉 /api
    → GET http://localhost:8000/user/list
    → Koa（8000）返回 JSON
    → Express 把响应原路返回给浏览器
    → 页面脚本读取 JSON
  ```

### 方案四：通过 Nginx 反向代理

- **页面入口**：`http://localhost`（不写端口时 HTTP 默认使用 `80` 端口）。页面也要由这个入口提供，参考配置中由 Nginx 直接托管 `client` 静态文件。
- **浏览器实际请求地址**：`http://localhost/user/list`
- **真实接口地址**：`http://localhost:8000/user/list`
- **实现思路**：Nginx 作为统一入口。页面请求命中 `root` 指向的 `client` 目录，返回静态 HTML；`/user/list` 请求命中反向代理规则，再由 Nginx 转发给监听 `8000` 端口的 Koa。第四份页面没有写 `8000`，只请求同源的 `http://localhost/user/list`。
- **为什么能解决**：对浏览器来说，页面和接口都来自 `http://localhost:80`，协议、主机、端口一致，属于同源请求，因此不需要 `Access-Control-Allow-*` 响应头。Nginx 到 Koa 是服务器之间的转发，不受浏览器同源策略约束，所以 Koa 不需要开启 CORS，原接口也无需修改。
- **请求链路**：

  ```text
  浏览器打开 http://localhost/04.index(...).html
    → GET http://localhost/user/list（浏览器视角为同源）
    → Nginx（80）命中 /user/list 的反向代理规则
    → 转发到 http://localhost:8000/user/list
    → Koa（8000）返回 JSON
    → Nginx 把响应返回给浏览器
    → 页面脚本读取 JSON
  ```

- **与方案三的关系**：两者本质都是“同源反向代理”，区别在代理层的位置。方案三由项目内的 Express 代码完成转发，并演示了 `/api` 前缀重写；方案四把转发交给 Nginx，浏览器直接请求无前缀的 `/user/list`。方案四需要额外安装配置 Nginx，仓库中没有对应的配置文件。

## 四、使用的技术

| 技术 | 项目中的用途 |
| --- | --- |
| Node.js（CommonJS） | Koa 与 Express 两个服务的运行环境 |
| Koa `^3.3.1` | 搭建 `8000` 端口的 API 与静态资源服务 |
| `@koa/router` `^16.0.0` | 注册 `GET /user/list` 路由 |
| `koa-static` `^5.0.0` | 托管 `client` 目录下的示例页面 |
| Koa 中间件 | 编写 CORS 响应头与 `OPTIONS` 预检处理逻辑（当前被注释） |
| Express `^5.3.0` | 搭建 `9000` 端口的页面与代理服务 |
| `http-proxy-middleware` `^4.2.2` | 把 `/api` 请求代理到真实后端并重写路径 |
| Nginx（需另行安装） | 方案四的静态页面入口与反向代理服务器；不属于 npm 依赖 |
| 原生 HTML + JavaScript | 编写四份最小演示页面 |
| XMLHttpRequest、fetch | 两种浏览器原生异步请求方式，逐一验证同一接口 |

## 五、项目结构与文件职责

```text
cross-domain-solution/
├── client/
│   ├── 01.index(部署在同一个服务器中).html   # 方案一：同源相对路径请求
│   ├── 02.index(通过配置CORS).html           # 方案二：从 5500 跨域直连 8000
│   ├── 03.index(通过Node代理的方式).html      # 方案三：请求 9000 的代理地址
│   └── 04.index(通过Nginx代理的方式).html     # 方案四：请求 localhost 并交给 Nginx 转发
├── proxy/
│   └── index.js                              # Express 静态服务 + /api 代理转发
├── src/
│   └── app.js                                # Koa 静态服务 + 用户接口 + 可选的 CORS 中间件
├── package.json                              # 依赖声明（暂无 start/dev 脚本）
├── package-lock.json
├── README.md
└── .gitignore
```

仓库内没有 `nginx.conf` 等 Nginx 配置文件；方案四所需的 Nginx 配置需要在本机自行添加，最小参考配置见下一节。

## 六、运行与观察

在项目根目录安装依赖并启动两个 Node 服务（`package.json` 中没有配置启动脚本，直接用 `node` 运行）：

```powershell
npm install

# 终端 1：启动 Koa 后端及静态服务
node src/app.js

# 终端 2：启动 Express 代理服务
node proxy/index.js
```

启动成功后会分别输出：

```text
server is running at port 8000
express proxy server is running at port 9000
```

然后按方案分别访问：

1. **方案一**：浏览器打开 `http://localhost:8000/01.index(部署在同一个服务器中).html`。
2. **方案二**：先用 VS Code Live Server 打开 `client/02.index(通过配置CORS).html`（页面源为 `http://localhost:5500`），并确保已按下方注意事项启用并修正 Koa 的 CORS 中间件。
3. **方案三**：浏览器打开 `http://localhost:9000/03.index(通过Node代理的方式).html`，需要同时运行 Koa 和 Express 两个服务。
4. **方案四**：在本机安装并配置 Nginx（参考配置见下），启动 Nginx 和 Koa 的 `8000` 端口服务后，浏览器打开 `http://localhost/04.index(通过Nginx代理的方式).html`。方案四不依赖 Express，不需要启动 `node proxy/index.js`。

### 方案四的 Nginx 参考配置

仓库没有提供 Nginx 配置文件，下面的 `server` 块只是配合当前 04 页面的最小配置示例，需要添加到本机 Nginx 的 `http` 配置中，并把 `root` 改为项目的实际路径：

```nginx
server {
    listen 80;
    server_name localhost;

    # 指向项目里的 client 目录；Nginx 配置中建议使用正斜杠
    root D:/path/to/cross-domain-solution/client;

    # 04 页面实际请求的是 /user/list，不带 /api 前缀
    location = /user/list {
        proxy_pass http://localhost:8000;
    }
}
```

- `root` 让 Nginx 直接托管 `client` 下的 `04.index(通过Nginx代理的方式).html` 等静态文件。
- `location = /user/list` 精确匹配该路径；`proxy_pass http://localhost:8000;` 没有附加 URI，会把原始请求路径 `/user/list` 原样转发给 Koa，因此后端路由能够匹配。
- 修改配置后按本机 Nginx 的安装方式检查配置并启动或重载（常见命令为 `nginx -t`、`nginx -s reload`），并确保 `8000` 端口的 Koa 已经启动。
- 浏览器必须访问 **Nginx 的地址** `http://localhost/04.index(通过Nginx代理的方式).html`。不要通过 `8000`、`9000` 或 Live Server 的 `5500` 端口打开 04 页面，否则页面源和 `http://localhost/user/list` 不同源；也不要直接用 `file://` 打开。

在对应服务和代理配置就绪后，打开浏览器开发者工具，在 **Console** 中可以看到每个页面分别通过 XHR 和 fetch 打印出的同一条用户列表数据；在 **Network** 中可以看到四份页面的实际请求地址。方案一、方案三、方案四正常读取数据时都不需要 CORS 响应头；方案二的跨域响应必须带允许的 CORS 响应头才能被页面脚本读取。

## 七、注意事项与当前局限

- **方案二的 CORS 中间件当前被注释**：只有取消 `src/app.js` 中 `app.use(async (ctx, next) => { ... })` 整段的注释，Koa 才会返回 CORS 响应头。

  同时，这段中间件在非 `OPTIONS` 分支中先 `await next()`，最后又执行了一次 `return next()`。取消注释后，普通 `GET` 请求会因为 Koa 检测到 `next() called multiple times` 而返回 `500 Internal Server Error`。练习方案二时应删除最后那一行 `return next()`，只保留 `OPTIONS` 提前返回 `204`、其余请求 `await next()` 的逻辑。

- **通配源与凭据不能同时用于携带凭据的请求**：示例中间件同时设置了 `Access-Control-Allow-Origin: *` 和 `Access-Control-Allow-Credentials: true`。当前页面未携带 Cookie 等凭据，因此不受影响；如果以后使用 `xhr.withCredentials = true` 或 `fetch(..., { credentials: "include" })`，浏览器不会接受通配源，应把 `*` 改成明确的可信来源白名单。

- **CORS 不是登录鉴权**：允许跨域只代表浏览器允许该源读取响应，不能替代身份认证和接口权限控制；生产环境不建议对敏感接口使用 `*`。

- **同一主机名要前后一致**：`localhost` 和 `127.0.0.1` 属于不同源，排查跨域问题时不要混用。

- **方案四的页面注释与实际请求地址不一致**：`04` 文件顶部注释写的是 `localhost/api/user/list`，但 XHR 和 fetch 实际都请求 `http://localhost/user/list`，没有 `/api` 前缀。上面的参考配置按实际代码匹配 `/user/list`。如果想改成带 `/api` 的地址，需要同时修改页面的两处请求 URL 为 `http://localhost/api/user/list`，并把 Nginx 的代理规则改为带前缀重写的形式，例如 `location /api/ { proxy_pass http://localhost:8000/; }`（`proxy_pass` 末尾的 `/` 会把 `/api/` 替换掉，从而转发到 `/user/list`）。

- **方案四依赖本机 Nginx，仓库未包含其配置**：仓库只新增了 04 客户端页面，`package.json` 的依赖也不包含 Nginx，需要自行安装并添加配置。参考配置监听 `80` 端口；若本机 `80` 已被占用而改用例如 `8080`，要同步修改 `listen`、访问页面的 URL，以及 04 页面里两处写死的请求地址（改为 `http://localhost:8080/user/list`）。Nginx 未启动、`proxy_pass` 地址写错或 `root` 路径不对时，会出现无法连接、`404` 或 `502`，与是否跨域无关。

- **这是教学级最小示例**：接口只有 `GET /user/list`，数据写死；每份页面同时执行 XHR 和 fetch，所以会发出两次请求、打印两次结果；没有处理错误、加载状态、业务鉴权或使用前端构建工具。Node 代理地址、Nginx 的代理目标和端口以及页面中的请求地址都是写死的，改动服务端口时需同步修改对应配置。

## 八、一句话总结

本项目通过「**同源部署**、**CORS 授权**、**Node 代理转发**、**Nginx 反向代理**」四种方式，演示了如何在浏览器同源策略下让前端页面拿到 `8000` 端口用户列表接口的数据：方案一消除跨域，方案二由后端授权跨域，方案三和方案四分别由 Node/Express 与 Nginx 作为同源入口代为转发。
