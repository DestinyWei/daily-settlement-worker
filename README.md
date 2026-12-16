# Daily Settlement Worker

An independent, single-store tool for reviewing AllScale checkout receipts and preparing daily Claim Links. The operator owns the Cloudflare deployment. **Preview is the default.** No real payments are created until you explicitly enable live mode.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/DestinyWei/daily-settlement-worker)

[Open the deployment page](https://deploy.workers.cloudflare.com/?url=https://github.com/DestinyWei/daily-settlement-worker) · [中文说明](#中文说明)

## Get started

1. Sign in to Cloudflare. Connect your GitHub or GitLab account if prompted. Keep the new repository private where possible. Select a fresh Worker and D1 database. Cloudflare provisions the database and the five-minute schedule from the template.
2. Under **ADMIN_KEY**, use a password manager to create and save a unique random 32-character alphanumeric password. Click **Deploy**. This password also protects your encrypted configuration. Never enter payment credentials on this screen or commit secrets to Git. If the prompt is missing, add the password in the Worker's Settings → Variables and Secrets → Add → Secret, named ADMIN_KEY, and deploy. No one can enroll without it.
3. Click **Visit** on your own deployed Worker. Bookmark the permanent URL. Sign in with your ADMIN_KEY. Paste your checkout credentials and any separate payout credentials. **Verify & continue** signs a read-only [AllScale ping](https://developer.allscale.io/api-reference/test-routes). This checks signatures, not production payout rights.
4. Enter your payout store ID, network, asset and daily principal cap. Check your UTC offset and settlement time. You can leave notifications for later and save in preview mode. Store, API key IDs, origin, network, asset and UTC offset are locked on save.
5. In **Connection checks**, copy the setup request and provide it to your authorized account contact to register both signed webhook URLs. Do not replace an existing merchant webhook. If the store cannot send both callbacks independently, resolve this before using the tool. Compare daily CSV exports with the platform ledger for at least one full day.

## Delivery and activation

- For Telegram, create a dedicated bot with @BotFather, send it /start privately and use **Detect private chat** within 15 minutes. Email requires an approved Brevo transactional sender. Send and verify the test code. For both channels enter the email code followed by the Telegram code.
- A single channel sends only the claim code. Open the funded link from your bookmarked dashboard. With both channels the link is emailed and the code arrives on Telegram. Check the full address, network and amount before submitting a claim.
- Before enabling payouts, verify merchant authorization, live auto-payout scope, available balance including fees and any egress IP allowlist. Confirm your provider's production availability and the fee agreement. The tool does not calculate a separate commission or verify that your contract rate was applied. A claim code does not lock a wallet address. Do not enable live mode if the merchant requires that restriction.
- Live activation requires a recent scheduler run, at least one valid receipt, verified delivery and explicit confirmation. Creating a link moves funds immediately. The operator still needs to complete the claim. Monday activation first covers Tuesday's receipts for a Wednesday run. Pausing cannot reverse transactions already in progress. Start with a small cap and review the original reference before handling any uncertain result.

## Limits and recovery

One operator, store, asset and network per deployment. Totals use the arrival day of signed confirmed callbacks and net_income_amount. A fixed UTC offset does not adjust for daylight saving time. No historical import, full wallet sweep, automatic handling of manual refunds or detection of entirely missing transactions. Reconcile independently. Timeouts reuse the same reference and claim code. Missed days, conflicting assets, invalid net amounts, over-cap totals and days above 500 receipts require manual review. Never start a second deployment for the same ledger or manually resubmit an uncertain batch before checking it.

Keep the same Worker hostname, database and ADMIN_KEY. Changing the key prevents decryption. Save backups in a password manager. Disable request logging and restrict administrative access. Configure a stable hostname before setup. For business-critical service review [Cloudflare's domain guidance](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/), CPU limits and monitoring. Use HTTPS. Local tests use synthetic data and simulated providers. No live-payment assurance or security audit is implied.

## 中文说明

1. 点上方 **Deploy to Cloudflare**。登录 Cloudflare，首次按提示连接 GitHub 或 GitLab。新建独立项目和数据库，建议客户自己的仓库设为私有。数据库和定时任务由配置自动创建。
2. 部署页的 **ADMIN_KEY** 填密码管理器生成的 32 位随机字母数字组合，保存好再部署。这是管理密码和数据加密依据，丢失后无法直接恢复。若部署页没有该输入框，在 Worker 的 Settings → Variables and Secrets 添加同名 Secret 并部署。不要把支付密钥填到 Git 仓库。
3. 点 **Visit**，在自己的 Worker 网址登录。填入收款密钥，若出款使用另一组密钥也一并填写。网页用只读接口验证签名。检查出款店铺 ID、时间、时差、币种、网络和限额。通知可稍后设置。首次保存后店铺、密钥 ID、域名、币种、网络和时差会锁定。
4. 在连接检查中复制给 AllScale 的英文说明，登记收款和领取回调。已有回调时先确认支持并行投递，切勿覆盖。按回调到达日汇总实收净额，无法发现完全漏发的订单。至少核对一个完整日的 CSV 及平台账单。
5. 正式启用前验证通知、权限、限额、费率、余额及出口 IP 要求。创建链接会立即划出资金，仍需人工核对并输入地址。领取码无法锁定收款钱包。若商户必须锁址，请仅使用试算。周一启用将从周二入账开始统计，周三首次正式执行。暂停无法撤回在途资金。异常、超额、每日超过 500 笔或错过窗口的批次需人工处理。禁止重复部署处理同一商户账本。

## Development

Use Node.js 22.22 or later. Run `npm ci`, `npm test` and `npm run check`. For local development copy .dev.vars.example to .dev.vars, supply a disposable ADMIN_KEY, then use `npm run dev`. Local HTTP cannot enable live mode. The build generates worker.js from src/ui.html and src/worker.js. No runtime dependencies. Never deploy local test credentials.

[Cloudflare deploy buttons](https://developers.cloudflare.com/workers/platform/deploy-buttons/) · [Checkout webhook](https://developer.allscale.io/webhooks/checkout-webhook) · [Auto-Payout API](https://developer.allscale.io/api-reference/claim-links/create-auto-payout) · [Claim Link webhook](https://developer.allscale.io/webhooks/claim-link-webhook)
