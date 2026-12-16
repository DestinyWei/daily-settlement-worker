# Daily Settlement Worker

An independent, single-store tool for reviewing AllScale checkout receipts and preparing daily Claim Links. The operator owns the Cloudflare deployment. **Preview is the default.** No real payments are created until you explicitly enable live mode.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/DestinyWei/daily-settlement-worker)

[Open the deployment page](https://deploy.workers.cloudflare.com/?url=https://github.com/DestinyWei/daily-settlement-worker) · [中文说明](#中文说明)

## Get started

1. Sign in to Cloudflare. Connect your GitHub or GitLab account if prompted. Keep the new repository private where possible. Select a fresh Worker and D1 database. Cloudflare provisions the database and the five-minute schedule from the template.
2. Select **Deploy**. No admin password is needed. Open **Visit**. If the site has no active URL, check **Domains → Production**. Choose a stable hostname before pairing.
3. On your own HTTPS URL click **Create a passkey**. Complete the device prompt. Copy the device binding value, save a backup in a password manager, then open your own Cloudflare Worker → **Settings → Runtime variables and secrets → Add**. Choose **Secret**, name it `OWNER_PASSKEY`, paste the binding value and click **Deploy**. Only approve a value you personally created on this Worker. Never use one supplied by another person or a link. The device’s private key stays with your authenticator.
4. Return to your bookmarked site, click **Already approved in Cloudflare** or refresh and sign in using your device. The public registration page cannot claim your site. Cloudflare account access is required to authorize the credential. Sessions expire after 15 minutes.
5. Enter your checkout credentials and any separate payout credentials. **Verify & continue** signs a read-only [AllScale ping](https://developer.allscale.io/api-reference/test-routes). This checks signatures, not live payout rights.
6. Confirm the network, asset, fixed UTC offset and settlement time. The name is optional. You can defer notifications and save in preview mode. API key IDs, origin, network, asset and UTC offset lock on first save.
7. In **Connection checks**, copy the setup request and provide it to your authorized account contact to register both signed webhook URLs. Do not replace an existing merchant webhook. If the store cannot send both callbacks independently, resolve this before using the tool. Compare daily CSV exports with the platform ledger for at least one full day.

**Store matching.** The payout API key selects the store. The documented ping has no store ID. The first signed [Claim Link callback](https://developer.allscale.io/webhooks/claim-link-webhook) matching a recorded reference, link, amount and asset pins the store ID. Later mismatches are rejected. Existing ledgers keep their original store and reference format. Before enabling live mode, confirm which store owns the credentials. Automatic binding happens after funding and cannot verify your intended store in advance.

## Gmail without a domain

1. Under **Delivery**, choose **Send with Gmail**. Enter your Gmail address. A dedicated mailbox is preferable. The code goes to this inbox unless you expand **Change recipient** and enter a different address.
2. In Google, select the same account. Turn on [2-Step Verification](https://myaccount.google.com/signinoptions/two-step-verification) if needed. Select [Create app password](https://myaccount.google.com/apppasswords), enter **Daily Settlement**, and click **Create**. If the option is missing, check [Google Help](https://support.google.com/mail/answer/185833). Some accounts cannot use app passwords. You can choose **Decide later** to continue in preview.
3. Paste the 16-character app password in your own assistant. Spaces are removed automatically. Never use your regular Google password or share the app password. Check the recipient and click **Save & send code**. Enter the 8-character code from the latest **Gmail verification** email within 10 minutes. Select **Verify and finish**. If needed, check Spam and All Mail or resend after 30 seconds. To return from preview, choose **Finish Gmail setup**. Verification keeps payouts off. During settlement Gmail delivers only the claim code. Open the link in your dashboard.
4. This uses [Gmail SMTP](https://developers.google.com/workspace/gmail/imap/imap-smtp) over TLS on port 465. It requires no Cloudflare sending domain, MAIL_FROM or Cloudflare recipient verification. Google sending limits, login controls and network restrictions apply. The Cloudflare email option below uses a separate sending path.
5. The reusable app password is encrypted in your deployment's D1 settings and can be decrypted by the Worker. Only grant administrative and deployment permissions to people you trust. An app password has broader access than send-only OAuth. Revoke it in Google when no longer needed or if compromised. Saving another channel removes it from current settings. Update the credential after changing your Google password and verify delivery again.

## Cloudflare email (optional)

- **Operator setup, once per deployment.** In Cloudflare → Compute → Email Service → [Email Sending](https://dash.cloudflare.com/?to=/:account/email-service/sending), use an [onboarded sending domain](https://developers.cloudflare.com/email-service/configuration/domains/). A workers.dev address alone cannot send mail. Review the DNS changes with the domain owner before onboarding. Email Sending alone does not require moving your inbound mail.
- In Worker → Settings → Runtime variables and secrets, add a **Secret** named `MAIL_FROM` with a sender like `settlement@your-domain.example` on that domain. The template includes the native `EMAIL` send binding. Existing deployments need the same send_email entry as wrangler.jsonc. Do not use a gmail.com address as the sender.
- **Recipient setup.** On Workers Free, add the recipient (Gmail supported) under [Destination Addresses](https://dash.cloudflare.com/?to=/:account/email-service/routing/destination-addresses) and verify the link from Cloudflare. [Sending to verified recipients is free](https://developers.cloudflare.com/email-service/configuration/destination-addresses/). Domain registration and other service usage are separate. Avoid unverified recipients on paid plans.
- In the assistant select Email and enter only the recipient. Save, then choose **Send test code** and verify the code within 10 minutes. No Gmail password or external mail API key is needed. If email is not configured, you can still save in preview or use Telegram.
- For existing email users, pause and reconcile before upgrading. The old provider is never called and the prior verification is not reused. Save or verify again to discard old email credentials from the current configuration and revoke them at the old provider. Do not change the sender while a payout is in progress.

## Delivery and activation

- Confirm the local daily principal cap at activation. It defaults to 10,000 units of the selected token for new operators and retains any saved lower cap. This does not query or change the separate [AllScale signing policy](https://developer.allscale.io/api-reference/claim-links/create-auto-payout). A total above the local cap holds the whole batch.

- For Telegram, create a dedicated bot with @BotFather, send it /start privately and use **Detect private chat** within 15 minutes. Send and verify the test code. For both channels enter the email code followed by the Telegram code.
- A single channel sends only the claim code. Open the funded link from your bookmarked dashboard. With both channels the link is emailed and the code arrives on Telegram. Check the full address, network and amount before submitting a claim.
- Before enabling payouts, verify merchant authorization, live auto-payout scope, available balance including fees and any egress IP allowlist. Confirm your provider's production availability and the fee agreement. The tool does not calculate a separate commission or verify that your contract rate was applied. A claim code does not lock a wallet address. Do not enable live mode if the merchant requires that restriction.
- Live activation requires a recent scheduler run, at least one valid receipt, verified delivery and explicit confirmation. Creating a link moves funds immediately. The operator still needs to complete the claim. Monday activation first covers Tuesday's receipts for a Wednesday run. Pausing cannot reverse transactions already in progress. Start with a small cap and review the original reference before handling any uncertain result.

## Limits and recovery

One operator, store, asset and network per deployment. Totals use the arrival day of signed confirmed callbacks and net_income_amount. A fixed UTC offset does not adjust for daylight saving time. No historical import, full wallet sweep, automatic handling of manual refunds or detection of entirely missing transactions. Reconcile independently. Timeouts reuse the same reference and claim code. Missed days, conflicting assets, invalid net amounts, over-cap totals and days above 500 receipts require manual review. Never start a second deployment for the same ledger or manually resubmit an uncertain batch before checking it.

Preserve your hostname, database, original OWNER_PASSKEY and any existing ADMIN_KEY. The binding contains an encryption seed. Keep the exact value backed up privately. Removing or replacing a seed can prevent data recovery. Use a synced passkey or a backed-up authenticator. If a device is lost, restore the passkey from the same credential provider. Do not overwrite the binding with a new device record without a planned migration.

**V2 migration.** Keep the original ADMIN_KEY unchanged. It continues to decrypt existing records, but cannot log in. Pause and reconcile before upgrading a live instance. Scheduling stops while OWNER_PASSKEY is absent. Existing authorized schedules may resume when the binding is added. Use only a fresh or paused instance for testing. Never deploy the example keys from a test fixture.

 Disable request logging and restrict administrative access. Configure a stable hostname before setup. For business-critical service review [Cloudflare's domain guidance](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/), CPU limits and monitoring. Use HTTPS. Local tests use synthetic data and simulated providers. No live-payment assurance or security audit is implied.

## 中文说明

1. 点上方 **Deploy to Cloudflare**。登录 Cloudflare，首次按提示连接 GitHub 或 GitLab。新建独立项目和数据库，建议客户自己的仓库设为私有。数据库和定时任务由配置自动创建。
2. 直接点 Deploy，无需管理密码。点击 Visit 进入自己的固定网址。如果看不到访问地址，请检查 Domains → Production。绑定后不要更换域名。
3. 点“创建通行密钥”，用指纹、面容或系统解锁确认。点击“复制设备绑定值”，在密码管理器中做好备份。回到同一个 Cloudflare Worker → Settings → Runtime variables and secrets → Add，类型选 Secret，名称为 `OWNER_PASSKEY`，将绑定值粘贴到 Value 后点 Deploy。只使用自己在该页面生成的值，不能转发或使用别人给你的值。
4. 返回应用刷新，点“使用通行密钥登录”。首次确认后日常登录无需输入密码，每次会话有效 15 分钟。设备私钥由通行密钥提供方保管。请使用可同步和恢复的通行密钥，妥善备份绑定值。绑定值中含数据加密所需的随机密钥。旧版升级时保留原有 ADMIN_KEY，禁止直接覆盖原密钥或绑定值。升级前请暂停已有正式任务并核账，设备绑定后原计划可能恢复。
5. 填写收款密钥，出款使用独立密钥时再填写出款密钥。确认币种、网络、时差和结算时间，名称选填。首次保存后密钥 ID、域名、币种、网络和时差会锁定。出款密钥决定店铺。首条签名、批次、链接、金额和币种均匹配的出款回调会自动绑定店铺 ID，旧账本保留原绑定。首笔出款前请先确认密钥所属店铺。
6. 没有域名时，在「接收通知」选择 **Gmail 直接发送**。建议使用专用邮箱。
   - 输入自己的 Gmail 地址。默认发给自己，需要换收件人时再展开填写。
   - 在 Google 确认选中了同一个账号。如果还未开启[两步验证](https://myaccount.google.com/signinoptions/two-step-verification)，请先开启。进入[应用专用密码](https://myaccount.google.com/apppasswords)，应用名称填 **Daily Settlement**，点击「创建」。如果找不到这个选项，请查看 [Google 帮助](https://support.google.com/mail/answer/185833?hl=zh-Hans)，也可以选择「稍后设置」先试算。
   - 将 16 位应用专用密码粘贴回自己的结算助手，空格会自动去掉。请勿填写 Google 登录密码，也不要分享专用密码。助手会加密保存专用密码。它的权限较广，停用时请在 Google 撤销。
   - 核对收件地址，点击 **保存并发送验证码**。打开最新一封主题含 **Gmail verification** 的邮件，在 10 分钟内填入 8 位验证码，点击「验证并完成设置」。没有收到时可查看垃圾邮件和「所有邮件」，或等 30 秒后重发。如已回到试算页，点「继续验证 Gmail」即可返回。验证通过后仍处于试算模式。
7. 选用 Cloudflare 邮件时，管理员先在 Cloudflare 的 Email Sending 接入发件域名，然后在 Worker 设置里添加 Secret `MAIL_FROM`，值为该域名的发件地址。模板自带 EMAIL 绑定。免费版在 Email Routing → Destination Addresses 添加接收地址并点击验证邮件中的链接。助手页面只填收件邮箱，支持 Gmail。保存后点击“发送测试码”并在 10 分钟内验证。没有发信域名也可先试算或使用 Telegram。旧邮件用户升级前先暂停和核账，升级后重新验证并撤销旧服务密钥。
8. 在连接检查中复制给 AllScale 的英文说明，登记收款和领取回调。已有回调时先确认支持并行投递，切勿覆盖。按回调到达日汇总实收净额，无法发现完全漏发的订单。至少核对一个完整日的 CSV 及平台账单。
9. 正式启用时确认本地每日本金上限。新用户默认 10,000 个所选币种，可调低，超限暂停整批。已有上限保持不变。另行核实平台授权额度、通知、权限、费率、余额及出口 IP 要求。创建链接会立即划出资金，仍需人工核对并输入地址。领取码无法锁定收款钱包。若商户必须锁址，请仅使用试算。周一启用将从周二入账开始统计，周三首次正式执行。暂停无法撤回在途资金。异常、超额、每日超过 500 笔或错过窗口的批次需人工处理。禁止重复部署处理同一商户账本。

## Development

Use Node.js 22.22 or later. Run `npm ci`, `npm test` and `npm run check`. For local development use `npm run dev` with a disposable localhost passkey and put its OWNER_PASSKEY binding in .dev.vars. Local HTTP cannot enable live mode. The build generates worker.js from src/ui.html and src/worker.js. The build bundles SimpleWebAuthn for device verification. Never deploy local test credentials.

[Cloudflare deploy buttons](https://developers.cloudflare.com/workers/platform/deploy-buttons/) · [Checkout webhook](https://developer.allscale.io/webhooks/checkout-webhook) · [Auto-Payout API](https://developer.allscale.io/api-reference/claim-links/create-auto-payout) · [Claim Link webhook](https://developer.allscale.io/webhooks/claim-link-webhook)
