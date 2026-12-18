export interface SceneItem {
  id: string;
  timeAttr: string;
  timeLabel: string;
  title: string;
  description: string;
  art: string;
  showCouple?: boolean;
}

export interface SwatchItem {
  id: "lilac" | "blush" | "champagne" | "plum";
  label: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export const WEDDING = {
  meta: {
    title: "Aarav & Anjali · Wedding Invitation", // DEMO
    description:
      "You are warmly invited to celebrate the wedding of Aarav & Anjali on Sunday, February 14, 2027.", // DEMO
    canonical: "https://aarav-anjali-wedding.example.com/", // DEMO
    ogImage: "/images/og-cover.webp",
  },
  monogram: "A & A", // DEMO
  couple: {
    partnerOne: "Aarav", // DEMO
    partnerTwo: "Anjali", // DEMO
    heroDescription:
      "With joy in our hearts and the blessings of our families, we warmly invite you to celebrate the beginning of our forever in Kochi.", // DEMO
  },
  date: {
    display: "February 14, 2027", // DEMO
    weekdayTime: "Sunday · 10:30 AM", // DEMO
    monthYear: "February 2027", // DEMO
    dayNumber: 14, // DEMO
    startIso: "2027-02-14T10:30:00+05:30", // DEMO
    endIso: "2027-02-14T22:00:00+05:30", // DEMO
  },
  daySchedule: [
    { timeAttr: "2027-02-14T10:30", timeLabel: "10:30 AM", label: "Guest arrival" }, // DEMO
    { timeAttr: "2027-02-14T11:00", timeLabel: "11:00 AM", label: "The ceremony" }, // DEMO
    { timeAttr: "2027-02-14T19:00", timeLabel: "7:00 PM", label: "Reception & dance" }, // DEMO
  ],
  letter: {
    heading: "To our dearest family and friends,", // DEMO
    body: "We invite you to celebrate our wedding and share the first moments of our life together. It would mean the world to have you there.", // DEMO
    signOff: "With love,", // DEMO
  },
  scenes: [
    {
      id: "arrival",
      timeAttr: "2027-02-14T10:30",
      timeLabel: "10:30 AM", // DEMO
      title: "Guest Arrival", // DEMO
      description: "Join us for welcome refreshments before the morning ceremony.", // DEMO
      art: "/assets/stage-arrival.webp",
    },
    {
      id: "ceremony",
      timeAttr: "2027-02-14T11:00",
      timeLabel: "11:00 AM", // DEMO
      title: "The Ceremony", // DEMO
      description: "Gather with us as we exchange our vows under morning candlelight.", // DEMO
      art: "/assets/stage-ceremony.webp",
    },
    {
      id: "dinner",
      timeAttr: "2027-02-14T18:30",
      timeLabel: "6:30 PM", // DEMO
      title: "Evening Dinner", // DEMO
      description: "Take your seat for dinner and toasts with the people we love.", // DEMO
      art: "/assets/stage-dinner.webp",
    },
    {
      id: "dance",
      timeAttr: "2027-02-14T20:00",
      timeLabel: "8:00 PM", // DEMO
      title: "Our First Dance", // DEMO
      description: "We'll open the floor with our first dance, then invite you to join us.", // DEMO
      art: "/assets/stage-dance.webp",
      showCouple: true,
    },
  ] satisfies SceneItem[],
  venue: {
    eyebrow: "The Venue",
    name: "The Winter Garden", // DEMO
    address: "Grand Celebration Hall, Kochi, Kerala · Marine Drive Heritage Precinct", // DEMO
    mapsUrl: "https://maps.google.com/?q=Marine+Drive+Kochi+Kerala", // DEMO
    imageAlt: "A white wedding carriage beside the moonlit Winter Garden conservatory", // DEMO
  },
  swatches: [
    { id: "lilac", label: "Lilac" },
    { id: "blush", label: "Blush" },
    { id: "champagne", label: "Champagne" },
    { id: "plum", label: "Plum" },
  ] satisfies SwatchItem[],
  faqs: [
    {
      question: "When is the RSVP due?",
      answer: "Kindly reply by January 20, 2027.", // DEMO
    },
    {
      question: "Dietary requests?",
      answer: "Please include any allergies or dietary preferences in your RSVP.", // DEMO
    },
    {
      question: "When should I arrive?",
      answer: "Please arrive by 10:30 AM, ahead of the 11:00 AM ceremony.", // DEMO
    },
    {
      question: "Can I edit my RSVP?",
      answer: "Yes. Reopen your guest book entry, update your details, and sign again.", // DEMO
    },
  ] satisfies FaqItem[],
  rsvp: {
    whatsappNumber: "910000000000", // DEMO (+91 00000 00000)
    whatsappDisplay: "+91 00000 00000", // DEMO
    note: "Demo RSVP · Saved locally & opens WhatsApp.", // DEMO
  },
  finale: {
    farewell: "See you there!", // DEMO
    tag: "INVITATION DEMO · FEBRUARY 14, 2027", // DEMO
  },
} as const;
