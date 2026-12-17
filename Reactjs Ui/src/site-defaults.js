import pageDefaults from './page-defaults.json';
export const defaultSettings = {
  pages:pageDefaults,
  "content": {
    "en": {
      "title": "Your next QR code starts here.",
      "welcome": "Welcome! Turn your ideas into a QR code that feels like you.",
      "subtitle": "Share links, text, Wi-Fi and locations. Style your code and download it instantly.",
      "instructionsTitle": "From an idea to a scan in three steps",
      "steps": [
        "Choose the information you want to share.",
        "Pick a pattern, colors and an optional logo.",
        "Generate, download and test your QR code before sharing."
      ],
      "benefitsTitle": "Designed for your everyday moments",
      "benefits": [
        "Nine distinct patterns",
        "Two-color gradients and transparent backgrounds",
        "Your own icon or logo",
        "Codes are saved only when you choose to save them."
      ],
      "aboutTitle": "Small codes. Endless possibilities.",
      "about": "MHG QR Code Generator helps you share links, text, network details and locations in a beautifully customized code. Generated images are returned directly to your browser. Test the final result on the background where you will use it.",
      "footer": "Create. Customize. Share."
    },
    "ar": {
      "title": "رمزك القادم يبدأ من هنا.",
      "welcome": "أهلًا بك! حوّل أفكارك إلى رمز QR يعكس ذوقك.",
      "subtitle": "شارك الروابط والنصوص وشبكات Wi-Fi والمواقع، وخصّص رمزك وحمّله فورًا.",
      "instructionsTitle": "من الفكرة إلى المسح في ثلاث خطوات",
      "steps": [
        "اختر المعلومات التي تريد مشاركتها.",
        "خصّص النمط والألوان وأضف شعارك إن رغبت.",
        "ولّد الرمز وحمّله واختبره قبل مشاركته."
      ],
      "benefitsTitle": "خيارات تناسب تفاصيل يومك",
      "benefits": [
        "تسعة أنماط متنوعة",
        "تدرجات بلونين وخلفيات شفافة",
        "إضافة أيقونتك أو شعارك",
        "تُحفظ الرموز في حسابك عند اختيار الحفظ فقط."
      ],
      "aboutTitle": "رموز صغيرة، وإمكانات واسعة.",
      "about": "يساعدك MHG QR Code Generator على مشاركة الروابط والنصوص وبيانات الشبكات والمواقع برمز يعكس ذوقك. تُرسل الصور المولّدة مباشرة إلى متصفحك. اختبر النتيجة على الخلفية التي ستستخدمها عليها.",
      "footer": "أنشئ. خصّص. شارك."
    }
  },
  "appearance": {
    "defaultTheme": "light",
    "lightBackground": "#f2f5fa",
    "darkBackground": "#0d1422",
    "accent": "#2457d6",
    "maxWidth": 1184,
    "gap": 24,
    "radius": 18,
    "headingSize": 42,
    "panelPadding": 28
  },
  "sections": [
    {
      "id": "welcome",
      "visible": true
    },
    {
      "id": "instructions",
      "visible": true
    },
    {
      "id": "generator",
      "visible": true
    },
    {
      "id": "benefits",
      "visible": true
    }
  ],
  "features": {
    "registration": true,
    "logos": true,
    "gradients": true,
    "transparency": true,
    "location": true
  }
};
