// Keyify settings. Change these in one place.
// A blank value hides whatever needs it (for example no call button without a phone number),
// so nothing broken ever shows.
window.SITE = {
  // Shown on the call and text buttons. Digits only, with country code, e.g. "+14165551234".
  phone: "",
  // Number that gets text messages, if different from phone. Blank = same as phone.
  sms: "",
  // WhatsApp number in international form without "+", e.g. "14165551234". Blank hides the button.
  whatsapp: "",
  // Where job requests are sent. Make a free form at formspree.io and paste its address here,
  // e.g. "https://formspree.io/f/abcdwxyz". While it still says YOUR_FORM_ID, the form runs in
  // preview mode: nothing is sent, and the confirmation screen offers the text/call buttons instead.
  formEndpoint: "https://formspree.io/f/YOUR_FORM_ID",
  // Shown as a backup "email us" link when the form cannot send. Blank hides it.
  email: "",
  // Real Google reviews to show. Each: { name: "First name L.", text: "...", stars: 5 }.
  // The reviews block stays hidden while this list is empty. Never add made-up reviews.
  reviews: [],
  // Google rating to show next to reviews, e.g. { rating: 4.9, count: 37, url: "https://g.page/..." }. null hides it.
  googleRating: null
};
window.SITE.formReady = !/YOUR_FORM_ID/.test(window.SITE.formEndpoint) && !!window.SITE.formEndpoint;
