# 部署

## 线上链路

`main` 分支有推送时，[.github/workflows/deploy-tencent.yml](../.github/workflows/deploy-tencent.yml) 会把 `resources/` 目录打包，通过 SSH 发到服务器并替换 `/var/www/ndtool/resources`，然后重载 nginx。站点不需要构建，发上去的就是仓库里的文件。

需要的仓库 Secrets（已配置）：

| 名称 | 说明 |
| --- | --- |
| `DEPLOY_HOST` | 服务器地址 |
| `DEPLOY_USERNAME` | SSH 用户名 |
| `DEPLOY_SSH_KEY` | SSH 私钥 |

服务器上必须已经存在 `/var/www/ndtool/`，且 `nginx -t` 通过。工作流每次会用新目录替换旧的 `resources/`，并保留一份 `resources.bak-ci-<时间戳>` 备份；时间长了记得清理。

## CI

[.github/workflows/ci.yml](../.github/workflows/ci.yml) 在推送与 PR 时运行 `node --test`。项目零依赖，所以不需要 `npm install`。

## GitHub Pages

[.github/workflows/static.yml](../.github/workflows/static.yml) 把整个仓库发布到 GitHub Pages，但 `ndtool.cn` 解析在腾讯云服务器上，Pages 只起到跳转作用，不是线上的来源。

## nginx

[ndtool-nginx.conf](../ndtool-nginx.conf) 是配置参考，需要手动应用到服务器。和线上旧配置相比有两处变化：

- CSS / JS 的缓存从 1 年改为 7 天并要求重新验证。文件名不带哈希，长期缓存会让回访用户在发布后继续使用旧文件。
- 去掉了已废弃的 `X-XSS-Protection`，加上 `Referrer-Policy`。

nginx 的 `add_header` 不会被带 `add_header` 的 `location` 继承，所以每个 `location` 里都重复声明了安全头。

状态页探测的是域名根路径下的 `/health`，配置里保留了这个地址。

## 本地预览

```bash
npm run serve    # http://localhost:8080/resources/
```

## 发布前检查

```bash
npm test
```

通过后再合并到 `main`，工作流会自动部署。
