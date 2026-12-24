/**
 * Window's legal and support policies: one source of truth.
 *
 * Changing a policy? Bump POLICY_VERSION: new sign-ups record the version they agreed to.
 */

export const POLICY_VERSION = '2026-12-24'
export const POLICY_UPDATED = '24 December 2026'
export const SUPPORT_EMAIL = 'piyushmalik.work@gmail.com'
export const SELLER_REFUND_WINDOW_HOURS = 48

export interface PolicySection {
  heading: string
  paragraphs?: string[]
  bullets?: string[]
}

export interface PolicyDoc {
  title: string
  summary: string
  sections: PolicySection[]
}

export const REFUND_POLICY: PolicyDoc = {
  title: 'Super swipe refund policy',
  summary:
    'A super swipe reserves a product for you. If you cannot buy it, you get the super swipe back: first from the seller, and if that does not happen, from Window support.',
  sections: [
    {
      heading: 'When you get a super swipe back',
      paragraphs: ['You are owed your super swipe back whenever you used it on a product you then could not buy for a reason that was not your choice. For example:'],
      bullets: [
        'The seller had already sold the item offline and forgot to take the listing down.',
        'The item is out of stock, damaged, or not what the listing showed.',
        'The listed price or details were wrong and the seller will not honour them.',
        `The seller did not reply in the chat within ${SELLER_REFUND_WINDOW_HOURS} hours.`,
        'The shop closed or the seller account was removed.',
      ],
    },
    {
      heading: 'Step 1: the seller refunds it',
      bullets: [
        'Every super-swiped product appears in the seller’s app under “Super swipes · reserved”, with a REFUND SUPER SWIPE button.',
        'When the seller taps it, one super swipe goes straight back to your balance, the reservation is released, and you get an alert. Each super swipe can be refunded once.',
        `Sellers must refund within ${SELLER_REFUND_WINDOW_HOURS} hours of knowing they cannot sell you the item. Ask them in the chat first; most refunds happen there.`,
      ],
    },
    {
      heading: 'Step 2: if the seller does not refund, contact support',
      bullets: [
        'Open Profile → Help & support (or “Didn’t get a refund?” under the product in your bag) and start a conversation.',
        'The Window team handles your ticket. Include the product name and what happened. A team member can review your request and restore a super swipe.',
        'You can mark the ticket resolved when your issue is fixed.',
      ],
    },
    {
      heading: 'Other swipes and payments',
      bullets: [
        'Regular swipes: when you upgrade a pending like to a super swipe, the regular swipe you spent is returned automatically.',
        'Free daily swipes have no cash value and cannot be refunded.',
        'If you were charged for a swipe, super-swipe or token bundle but the credits did not arrive, or you were charged twice, contact support. After checking with Razorpay we refund the charge to the original payment method; banks usually take 5–7 working days to show it.',
        'Window does not take payment for the products themselves. You pay the seller directly, so returns and refunds for goods are between you and the seller. Report sellers who break their promises through support.',
      ],
    },
  ],
}

export const PRIVACY_POLICY: PolicyDoc = {
  title: 'Privacy policy',
  summary:
    'We collect only what Window needs to show you nearby products, connect you with sellers and keep your account safe. We do not sell your data, show ads or use tracking cookies.',
  sections: [
    {
      heading: 'Who we are and the law we follow',
      paragraphs: [
        'Window (“we”) runs the Window app and website, a marketplace and social platform where people list things for sale, swipe on listings near them and chat. We are the data fiduciary (under Indian law) and the controller (under the GDPR and similar laws) for the personal data described here.',
        'Window is based in India. Indian laws, including the Information Technology Act, 2000 and the Digital Personal Data Protection Act, 2023, apply as their provisions come into force. Your rights may also depend on where you live.',
      ],
    },
    {
      heading: 'What we collect and why',
      bullets: [
        'Account: your name and email address, and a password (stored only as a secure hash by Firebase Authentication) or your Google sign-in. Needed to create and protect your account.',
        'Age: whether you are 18 or over, or 13 to 17. For 13 to 17 year olds, a parent or guardian’s email address, so they can confirm the account. We do not ask for date of birth.',
        'Shoppers: your area and up to three interests. We save an area label and coordinates rounded to about 1 km. GPS is optional. Needed to show products near you.',
        'Guest browsing: Firebase can store passes and queued likes under an anonymous ID. When you sign in, those choices can move to your account. Inactive guest sessions are scheduled for cleanup after 30 days.',
        'Activity: products you swipe on, likes, matches, chat messages with sellers, reviews and alerts. Needed to run the service you asked for.',
        'Purchases: the bundle, amount and Razorpay payment ID. Razorpay collects your payment details; we never see or store card numbers, UPI PINs or bank passwords.',
        'Sellers: owner name, mobile number and email (to contact you and keep fake shops out), shop name, description, tags, storefront photo, product listings and the shop’s map location. Shop and product details are public by design.',
        'Support: the messages you send to Window support and the ticket status.',
        'Reports: what you report, why, and when. The person you report is not told who reported them.',
        'Consent record: the date and version of these terms and this policy you agreed to.',
      ],
      paragraphs: ['We do not ask for Aadhaar, PAN, bank account numbers, biometrics or health data. Do not post them in chats or listings.'],
    },
    {
      heading: 'What we do not do',
      bullets: [
        'No advertising, no ad networks and no selling or renting of personal data.',
        'No analytics or tracking cookies, and no cross-site tracking.',
        'We use your area, interests, last visit and swipe history to decide which listings to show. See “How listings are ordered” in the Terms.',
      ],
    },
    {
      heading: 'Storage on your device',
      paragraphs: ['Window stores a few items in your browser or app storage. These are strictly necessary for the app to work, except the optional metrics, which are off unless you turn them on.'],
      bullets: [
        'Sign-in session (Firebase Authentication, in IndexedDB).',
        'Your area, interests and search radius, so the feed works before you sign up.',
        'Your last visit and a session shuffle for the feed. If anonymous login is unavailable, we can keep queued likes in this tab until sign-in or until the tab closes.',
        'Whether you last used the shopper or seller side, and your storage choice.',
        'Optional: on-device performance measurements for the evaluation-metrics screen. They never leave your device.',
      ],
    },
    {
      heading: 'Who processes your data for us',
      paragraphs: [
        'Window uses the services below. These providers may process data outside India. We do not sell personal data or share it for advertising.',
      ],
      bullets: [
        'Google Firebase (Authentication and Cloud Firestore): accounts and app data.',
        'Twilio Verify sends a verification code to your seller phone number. Never share that code with support.',
        'Cloudinary: hosts the photos sellers upload.',
        'Razorpay: processes payments for bundles and tokens. Our server checks every payment with Razorpay before anything is added to your account.',
        'OpenStreetMap receives the map area you view. Nominatim receives typed searches or coordinates for address lookup. Shopper pins are rounded before lookup. Shop pins are precise and public. These services also receive your IP address.',
        'Our email provider handles guardian confirmation links, report alerts and support ticket references.',
      ],
    },
    {
      heading: 'Who can see what',
      bullets: [
        'Sellers see your display name, the product you liked and your messages to them. A public listing shows whether the item is reserved. Reservation identities are private to the parties and Window.',
        'Shoppers see shop details, product listings and the shop owner’s name. Seller business contacts entered in listings are public. Verification details stay private.',
        'Reviews you post are public with your display name.',
      ],
    },
    {
      heading: 'How long we keep it',
      bullets: [
        'Account, listings, chats and reviews: while your account is open. To protect you from someone else deleting your account, a person on the Window team first confirms a deletion request really comes from you, then erases these. We aim to finish within 30 days of confirming.',
        'Reports: 1 year, so repeated problems can be spotted.',
        'Support tickets: 180 days after they are closed.',
        'Purchase records: as long as tax and accounting law requires.',
      ],
    },
    {
      heading: 'Your rights',
      paragraphs: ['Wherever you live, you can:'],
      bullets: [
        'Get a copy of the personal data we hold about you and who we shared it with (in a portable format if you ask).',
        'Correct or update it (most of it directly in Profile).',
        'Have it erased, and withdraw consent at any time, through Profile → Delete my account. Withdrawing consent does not affect processing already done.',
        'Object to or ask us to restrict particular processing.',
        'Nominate someone to exercise these rights if you die or become unable to (India).',
        'Not be treated differently for using these rights.',
        'Complain to us first, and then to your regulator: the Data Protection Board of India, your EU/UK data protection authority, or your state attorney general or privacy agency in the US.',
      ],
    },
    {
      heading: 'Security',
      paragraphs: [
        'Window uses HTTPS, Firebase access rules and Razorpay checkout. We will notify affected people and authorities of personal data breaches as required by applicable law.',
      ],
    },
    {
      heading: 'Children and teenagers',
      paragraphs: [
        'You must be at least 13 to have a Window account. If you are 13 to 17, a parent or legal guardian has to confirm your account by email before you can like products or chat. Until then you can only browse. Selling and buying paid credits require an adult account. They can withdraw consent at any time by writing to us.',
        'We never show ads to anyone, and we never use a young person’s activity for advertising, profiling or tracking across other apps; we use it only to run the features they use (for example, not showing the same listing twice). If you believe a child under 13 has an account, use Report or contact us and we will delete it.',
      ],
    },
    {
      heading: 'Grievance officer and contact',
      paragraphs: [
        `For a complaint, privacy request or account deletion, email ${SUPPORT_EMAIL} or use Profile → Help & support. Include the listing link or ticket number if relevant. Never send passwords, payment PINs or intimate images.`,
        'Indian intermediary complaints have a 24-hour acknowledgement deadline and a seven-day resolution deadline. Some removal requests have shorter deadlines. The separate consumer e-commerce deadlines are 48 hours to acknowledge and one month to redress. The shorter applicable deadline governs.',
        'We will post changes to this policy here and, for significant changes, tell you in the app before they apply.',
      ],
    },
  ],
}

export const TERMS: PolicyDoc = {
  title: 'Terms and conditions',
  summary: 'The rules for using Window as a shopper or a seller. By creating an account you agree to them.',
  sections: [
    {
      heading: 'About Window',
      paragraphs: [
        'Window is an online marketplace and social platform: people list things for sale, others swipe on listings near them and chat with the seller. Window is an intermediary: sales happen directly between shopper and seller, who agree price, payment and delivery between themselves. Window is not the seller of any product listed. Location search is currently limited to India.',
      ],
    },
    {
      heading: 'Your account',
      bullets: [
        'You must be at least 18 to sell or purchase paid features.',
        'You must be at least 13. If you are 13 to 17 (or under the age of digital consent where you live), a parent or legal guardian must confirm your account and agree to these terms for you; they are responsible for your use of Window.',
        'Give accurate details, including your age group.',
        'Keep your password private. You are responsible for activity on your account.',
        'One person, one account. Do not impersonate anyone.',
      ],
    },
    {
      heading: 'How listings are ordered',
      paragraphs: [
        'Your search radius sets the area. In automatic mode it can expand if there are too few unseen listings. We leave out your own listings, unavailable items, listings hidden for review and items reserved by others.',
        'For unseen items, a match with any of your interests matters most. We check product tags, category and shop tags. Among matches, items added since your last visit come first. Other nearby items follow the matches. We shuffle each group for your session. Paying for a shop decoration does not improve ranking.',
        'Review rejections shows passed items separately, in the order of your chosen interests, then by oldest pass first.',
      ],
    },
    {
      heading: 'Swipes, super swipes and tokens',
      bullets: [
        'Shoppers get 5 free swipes a day. A right swipe costs one swipe; a super swipe reserves the product for you and opens a chat at once.',
        'Review guest likes in your Bag after signing in. Sending one uses the credit shown. You can discard it for free.',
        'Swipes, super swipes and upload tokens are digital credits for use inside Window only. They have no cash value and cannot be transferred.',
        'Prices are shown in Indian rupees before you pay. Payments are processed by Razorpay.',
        'Refunds of super swipes and failed payments follow the Super swipe refund policy, which is part of these terms.',
      ],
    },
    {
      heading: 'Sellers',
      bullets: [
        'List only items you have and can sell, with honest photos, descriptions and prices.',
        'Keep stock status up to date, and take listings down when items sell offline.',
        `If a shopper super swipes an item you cannot sell them, refund the super swipe from your seller home within ${SELLER_REFUND_WINDOW_HOURS} hours.`,
        'Do not list food, medicines, drugs, medical devices, electronics, weapons, counterfeit goods or anything illegal to sell in India.',
        'You are responsible for complying with laws that apply to your business, including consumer protection and tax laws.',
      ],
    },
    {
      heading: 'Reporting and moderation',
      bullets: [
        'Signed-in users can report a listing, shop or person with the Report button. Anyone can also email Window using the contact on this page.',
        'A listing reported by three different people is hidden while we review it. We remove content that breaks these terms or the law, and may suspend accounts that repeatedly do so.',
        'When we hide or remove your listing we tell you why. If you think we got it wrong, reply through Help & support and a person will look again.',
        'Under the Indian IT Rules, qualifying complaints about intimate imagery or electronic impersonation require action to remove or disable access within two hours. Certain other removal complaints have a 36-hour deadline. These deadlines do not depend on the number of reports.',
      ],
    },
    {
      heading: 'Reviews',
      bullets: [
        'Only shoppers who matched with a seller can review that product. Reviews must reflect your genuine experience.',
        'Do not post paid, incentivised or fake reviews, or review your own products. We remove reviews that break these rules and may close the accounts involved.',
      ],
    },
    {
      heading: 'Things you must not do',
      bullets: [
        'Harass, threaten or defraud other people, or share their personal data without permission.',
        'Post content that is unlawful, obscene, defamatory, hateful or infringes someone’s rights.',
        'Try to break, overload or reverse-engineer the service, or create swipes, tokens or reviews by abusing bugs.',
      ],
    },
    {
      heading: 'Content you post',
      paragraphs: [
        'You keep ownership of photos and text you post. You give Window permission to host and display them inside the service for as long as they are posted. We may remove content that breaks these terms or the law, and we act on valid takedown requests as the IT Rules require.',
      ],
    },
    {
      heading: 'Support and disputes',
      paragraphs: [
        `Contact us through Profile → Help & support or at ${SUPPORT_EMAIL}. A member of the team reviews your request. For urgent complaints, use the email above. See the Privacy policy for complaint deadlines.`,
      ],
    },
    {
      heading: 'Liability',
      paragraphs: [
        'We work to keep Window available and accurate but cannot promise it will always be error-free. To the extent the law allows, Window is not liable for the quality, safety or legality of items sellers list or for dealings between shoppers and sellers. Nothing in these terms limits rights you have under the Consumer Protection Act, 2019.',
      ],
    },
    {
      heading: 'Ending your account',
      paragraphs: [
        'You can ask us to delete your account at any time from Profile → Delete my account. A person on the Window team first confirms the request is really from you, then erases your data as the Privacy policy describes. We may suspend accounts that break these terms, after telling you why where the law requires.',
      ],
    },
    {
      heading: 'Disputes, governing law and changes',
      paragraphs: [
        'You can contact Help & support or email us directly. Applicable statutory complaint deadlines take priority over our ordinary support process.',
        'If we cannot agree, either of us may suggest mediation before going to court. Nothing here stops you from going to a consumer forum or court where the law gives you that right.',
        'These terms are governed by the laws of India. If you use Window as a consumer outside India, you also keep the protection of the mandatory laws of the country where you live, and you may bring a claim in the courts there. In India you may use the Consumer Commissions (including e-Daakhil) or the courts with jurisdiction.',
        'Disputes between shoppers and sellers about goods are between them; we will help through support where we can.',
        'We will tell you in the app before significant changes to these terms take effect.',
      ],
    },
  ],
}
