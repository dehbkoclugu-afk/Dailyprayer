import type { AppLocale } from './applicationLocales';

interface WelcomeCopy {
  pray: string;
  free: string;
  personalize: string;
  today: string;
}

export const welcomeCopy = {
  en: { pray: 'Pray now', free: 'Free', personalize: 'Personalize my day', today: 'Go to Today' },
  tr: { pray: 'Şimdi dua et', free: 'Ücretsiz', personalize: 'Günümü kişiselleştir', today: 'Bugün’e geç' },
  pt: { pray: 'Orar agora', free: 'Grátis', personalize: 'Personalizar meu dia', today: 'Ir para Hoje' },
  es: { pray: 'Orar ahora', free: 'Gratis', personalize: 'Personalizar mi día', today: 'Ir a Hoy' },
  fr: { pray: 'Prier maintenant', free: 'Gratuit', personalize: 'Personnaliser ma journée', today: 'Aller à Aujourd’hui' },
  it: { pray: 'Prega ora', free: 'Gratis', personalize: 'Personalizza la mia giornata', today: 'Vai a Oggi' },
  de: { pray: 'Jetzt beten', free: 'Kostenlos', personalize: 'Meinen Tag gestalten', today: 'Zu Heute' },
  nl: { pray: 'Nu bidden', free: 'Gratis', personalize: 'Mijn dag aanpassen', today: 'Naar Vandaag' },
  ar: { pray: 'صلِّ الآن', free: 'مجانًا', personalize: 'خصّص يومي', today: 'انتقل إلى اليوم' },
  my: { pray: 'ယခု ဆုတောင်းပါ', free: 'အခမဲ့', personalize: 'ကျွန်ုပ်၏နေ့ကို စိတ်ကြိုက်ပြင်ဆင်မည်', today: 'ယနေ့သို့ သွားမည်' },
  'zh-Hans': { pray: '现在祈祷', free: '免费', personalize: '定制我的一天', today: '前往今天' },
  'zh-Hant': { pray: '現在祈禱', free: '免費', personalize: '自訂我的一天', today: '前往今天' },
  hr: { pray: 'Moli sada', free: 'Besplatno', personalize: 'Prilagodi moj dan', today: 'Idi na Danas' },
  cs: { pray: 'Modlit se nyní', free: 'Zdarma', personalize: 'Přizpůsobit můj den', today: 'Přejít na Dnes' },
  eo: { pray: 'Preĝi nun', free: 'Senpaga', personalize: 'Agordi mian tagon', today: 'Iri al Hodiaŭ' },
  ht: { pray: 'Priye kounye a', free: 'Gratis', personalize: 'Pèsonalize jounen m', today: 'Ale nan Jodi a' },
  haw: { pray: 'E pule i kēia manawa', free: 'Manuahi', personalize: 'Hoʻopilikino i koʻu lā', today: 'E hele i Kēia lā' },
  ja: { pray: '今すぐ祈る', free: '無料', personalize: '一日の流れを設定', today: '「今日」へ' },
  ko: { pray: '지금 기도하기', free: '무료', personalize: '내 하루 설정하기', today: '오늘로 이동' },
  la: { pray: 'Nunc orare', free: 'Gratis', personalize: 'Diem meum ordinare', today: 'Ad hodiernum diem' },
  fa: { pray: 'اکنون دعا کن', free: 'رایگان', personalize: 'روز مرا شخصی‌سازی کن', today: 'رفتن به امروز' },
  ro: { pray: 'Roagă-te acum', free: 'Gratuit', personalize: 'Personalizează-mi ziua', today: 'Mergi la Azi' },
  ru: { pray: 'Помолиться сейчас', free: 'Бесплатно', personalize: 'Настроить мой день', today: 'Перейти к «Сегодня»' },
  'sr-Latn': { pray: 'Pomoli se sada', free: 'Besplatno', personalize: 'Prilagodi moj dan', today: 'Idi na Danas' },
  'sr-Cyrl': { pray: 'Помоли се сада', free: 'Бесплатно', personalize: 'Прилагоди мој дан', today: 'Иди на Данас' },
  to: { pray: 'Lotu he taimí ni', free: 'Taʻetotongi', personalize: 'Fokotuʻutuʻu hoku ʻahó', today: 'ʻAlu ki he ʻAho ní' },
  uk: { pray: 'Помолитися зараз', free: 'Безкоштовно', personalize: 'Налаштувати мій день', today: 'Перейти до «Сьогодні»' },
  vi: { pray: 'Cầu nguyện ngay', free: 'Miễn phí', personalize: 'Cá nhân hóa ngày của tôi', today: 'Đến Hôm nay' },
  sq: { pray: 'Lutu tani', free: 'Falas', personalize: 'Përshtat ditën time', today: 'Shko te Sot' },
  da: { pray: 'Bed nu', free: 'Gratis', personalize: 'Tilpas min dag', today: 'Gå til I dag' },
  fi: { pray: 'Rukoile nyt', free: 'Maksuton', personalize: 'Mukauta päivääni', today: 'Siirry tähän päivään' },
  hu: { pray: 'Imádkozom most', free: 'Ingyenes', personalize: 'A napom testreszabása', today: 'Ugrás a mai napra' },
  lv: { pray: 'Lūgties tagad', free: 'Bez maksas', personalize: 'Pielāgot manu dienu', today: 'Doties uz Šodien' },
  mi: { pray: 'Karakia ināianei', free: 'Kore utu', personalize: 'Whakaritea taku rā', today: 'Haere ki Tēnei rā' },
  no: { pray: 'Be nå', free: 'Gratis', personalize: 'Tilpass dagen min', today: 'Gå til I dag' },
  pl: { pray: 'Pomódl się teraz', free: 'Bezpłatnie', personalize: 'Dostosuj mój dzień', today: 'Przejdź do Dzisiaj' },
  sv: { pray: 'Be nu', free: 'Gratis', personalize: 'Anpassa min dag', today: 'Gå till I dag' },
  tl: { pray: 'Manalangin ngayon', free: 'Libre', personalize: 'Iangkop ang araw ko', today: 'Pumunta sa Ngayon' },
} satisfies Record<AppLocale, WelcomeCopy>;
