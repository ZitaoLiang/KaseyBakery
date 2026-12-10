/**
 * KaseyBakery 站点配置文件 (Easy Store Configuration)
 * ---------------------------------------------------------
 * 无需懂代码：只需修改下方引号里的文字，即可更新店名、公告、运费、
 * 微信/WhatsApp 联系方式、海牙自提信息以及 Google Sheet 菜单链接。
 */

export const SITE_CONFIG = {
  brandName: 'KaseyBakery',
  city: 'Den Haag',
  country: 'Netherlands',
  currency: '€',
  currencyCode: 'EUR',
  defaultLang: 'zh', // 'zh' | 'en' | 'nl'

  // 营业状态横幅 (修改 open: false 即可切换为「店休模式」)
  shopStatus: {
    open: true,
    badge: {
      zh: '本周预售开放中 🥐',
      en: 'Weekly Pre-Order Open 🥐',
      nl: 'Wekelijkse Pre-order Open 🥐',
    },
    notice: {
      zh: '每周五 12:00 开放限量预售 · 下周二/周三现烤发货或海牙自提 💛',
      en: 'Limited weekly pre-orders open every Friday 12:00 · Freshly baked & dispatched Tue/Wed or Den Haag pickup 💛',
      nl: 'Wekelijkse pre-order opent elke vrijdag om 12:00 · Vers gebakken & verzonden op di/wo of afhalen in Den Haag 💛',
    },
    closedNotice: {
      zh: '小店短暂休假中 🎄 敬请期待下一次开团通知 🥐💛',
      en: 'Taking a short baking break 🎄 Stay tuned for our next drop 🥐💛',
      nl: 'Even een korte bakpauze 🎄 Houd ons in de gaten voor de volgende bakronde 🥐💛',
    },
  },

  // 运费与起送规则 (欧元)
  shipping: {
    pickupFee: 0,           // 海牙自提费用
    pickupMinOrder: 0,      // 海牙自提无最低消费
    postnlFee: 7.0,         // PostNL 荷兰全境邮费
    postnlFreeOver: 69.0,   // 满 €69 包邮
    postnlMinOrder: 25.0,   // 邮寄最低起送额 €25
  },

  // 海牙自提时间与区域提示
  pickupSlots: [
    {
      id: 'sat-afternoon',
      zh: '周六 14:00 – 17:00（海牙自提点）',
      en: 'Saturday 14:00 – 17:00 (Den Haag Pickup)',
      nl: 'Zaterdag 14:00 – 17:00 (Afhalen Den Haag)',
    },
    {
      id: 'tue-evening',
      zh: '周二 17:00 – 19:00（海牙自提点）',
      en: 'Tuesday 17:00 – 19:00 (Den Haag Pickup)',
      nl: 'Dinsdag 17:00 – 19:00 (Afhalen Den Haag)',
    },
  ],

  // 联系方式（替换成你自己的真实信息）
  contact: {
    wechatId: 'KaseyBakery_NL',           // 你的微信号
    whatsappNumber: '31600000000',        // 荷兰手机号（去掉+号和开头0，例如 31612345678）
    email: 'hello@kaseybakery.nl',        // 你的联系邮箱
    instagramHandle: '@kaseybakery.nl',   // Instagram 账号
    xiaohongshuName: 'KaseyBakery 海牙私房烘焙',
    pickupArea: {
      zh: '海牙 Den Haag（下单确认后微信/WhatsApp 发送具体门牌地址）',
      en: 'Den Haag (exact pickup address shared via WeChat/WhatsApp upon confirmation)',
      nl: 'Den Haag (exact afhaaladres wordt gedeeld via WeChat/WhatsApp na bevestiging)',
    },
  },

  // 付款方式提示（方案一：0手续费 Tikkie / 银行转账；未来可一键切 Mollie iDEAL）
  payment: {
    tikkieUrl: '', // 如果有固定 Tikkie 链接可填这里；留空则显示“确认订单后发送专属 Tikkie 链接”
    ibanNote: {
      zh: '提交后将订单发至微信或 WhatsApp，我们确认库存后会立即发送专属 Tikkie 付款链接（支持荷兰所有银行，0 手续费）。',
      en: 'Send your order summary via WeChat or WhatsApp. Once stock is confirmed, we will send you a personal Tikkie payment link (0% extra fee).',
      nl: 'Stuur je besteloverzicht via WeChat of WhatsApp. Zodra we de voorraad bevestigen, sturen we een Tikkie-betaallink (geen extra kosten).',
    },
  },

  // 【可选】Google Sheets 免费云端菜单同步
  // 使用方法：在 Google Sheets 中点击 文件 -> 共享 -> 发布到网络 -> 选择 CSV -> 复制链接粘贴到下方
  // 留空时默认使用本地 js/products.js 菜单数据
  googleSheetCsvUrl: '',

  // 【可选】免费订单记录 Webhook（如 Formspree 或 Google Apps Script URL）
  orderWebhookUrl: '',
};
