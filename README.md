# KaseyBakery 🥐

海牙手工亚洲烘焙独立站（**中 / 英 / 荷 三语** · **€0 托管方案**）。  
纯静态零构建架构，支持 **GitHub Pages 免费上线**、**Google Sheets 免费云端改菜单**、**海牙自提 / PostNL 邮寄运费自动计算**，以及 **一键生成预订单发微信 / WhatsApp + Tikkie 付款指引**。

---

## 一、如何免费发布到 GitHub Pages（€0 / 月）

> 提示：你的 `https://github.com/ZitaoLiang/ZitaoLiang` 是 GitHub 个人主页仓库（Profile README）。建议新建一个独立仓库（例如 **`KaseyBakery`**）来放网站，避免覆盖个人主页！

1. 在 GitHub 新建一个 Public 仓库，命名为 `KaseyBakery`（地址会是 `https://github.com/ZitaoLiang/KaseyBakery`）。
2. 在本地项目目录运行：
   ```bash
   git init
   git add .
   git commit -m "Launch KaseyBakery storefront"
   git branch -M main
   git remote add origin https://github.com/ZitaoLiang/KaseyBakery.git
   git push -u origin main
   ```
3. 打开 GitHub 仓库页面 → **Settings** → **Pages**：
   - **Source** 选择 `Deploy from a branch`
   - **Branch** 选择 `main` / `/ (root)` → 点击 **Save**
4. 等待约 30 秒，你的网站就会在下面这个免费网址上线：
   `https://zitaoliang.github.io/KaseyBakery/`

---

## 二、日常怎么修改微信号、运费和店休状态？

打开 [`js/config.js`](js/config.js)，直接修改对应字段即可：
- `shopStatus.open`：改成 `false` 一键切换为「休假/店休模式」
- `contact.wechatId`：改成你的真实微信号
- `contact.whatsappNumber`：改成你的荷兰手机号（如 `31612345678`，不要加 `+` 号或开头的 `0`）
- `contact.email`：改成你的联系邮箱
- `shipping`：可随时修改 PostNL 运费（默认 `€7`）、包邮门槛（默认 `€69`）和起送额（默认 `€25`）
- `payment.tikkieUrl`：如你创建了通用 Tikkie 链接可填进去，否则会自动提示顾客确认后发专属 Tikkie

---

## 三、如何连接 Google Sheets 实现“改表格自动更新菜单”？（免费）

1. 在 Google Sheets 新建一张表格，点击 **文件 → 导入 → 上传**，选择本项目中的 [`menu-template.csv`](menu-template.csv)。
2. 以后每周只需在表格里修改 `price`（价格）、`stock`（库存）或把 `sold_out` 改成 `true`。
3. 点击 Google Sheets 顶部菜单 **文件 → 共享 → 发布到网络**：
   - 选择你的工作表，格式选择 **逗号分隔值 (.csv)**，点击发布并复制链接。
4. 把复制的 CSV 链接粘贴到 [`js/config.js`](js/config.js) 的 `googleSheetCsvUrl` 字段里保存推送即可！

---

## 四、怎么换成你自己拍的烘焙实拍图？

直接把你的真实照片替换进 `assets/images/` 文件夹（保持同名即可，或者在 `js/products.js` / Google Sheet 里填新文件名）。建议尺寸为正方形 `1000×1000` 左右、`.jpg` 格式，加载速度最快。
