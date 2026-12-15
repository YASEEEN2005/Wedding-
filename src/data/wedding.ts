export interface EventItem {
  id: string;
  roman: string;
  title: string;
  subtitle: string;
  dateLabel: string;
  timeLabel: string;
  venue: string;
  description: string;
  icon: "diya" | "rings" | "champagne";
  startIso: string;
  endIso: string;
}

export interface StoryBeat {
  chapter: string;
  year: string;
  title: string;
  text: string;
}

export interface GalleryItem {
  id: string;
  baseName: string;
  alt: string;
  caption: string;
  frame: "arch" | "tall" | "wide" | "square";
}

export const WEDDING = {
  meta: {
    title: "Aarav & Anjali — Wedding Invitation | 14 February 2027", // DEMO
    description:
      "You are warmly invited to celebrate the wedding of Aarav & Anjali on Sunday, 14 February 2027 in Kochi, Kerala.", // DEMO
    canonical: "https://aarav-anjali-wedding.example.com/", // DEMO
    ogImage: "/images/og-cover.webp",
  },
  monogram: "A & A", // DEMO
  couple: {
    partnerOne: {
      role: "The Groom", // DEMO
      name: "Aarav", // DEMO
      fullName: "Aarav Menon", // DEMO
      parents: "Son of Meera & Rajesh Menon", // DEMO
      bio: "An architect who sketches under starlight and believes every quiet melody deserves a dance.", // DEMO
      imageBase: "couple-aarav",
      imageAlt: "Illustrated moonlight portrait of Aarav in an ivory and lavender ballroom tuxedo", // DEMO
    },
    partnerTwo: {
      role: "The Bride", // DEMO
      name: "Anjali", // DEMO
      fullName: "Anjali Nair", // DEMO
      parents: "Daughter of Lakshmi & Vijay Nair", // DEMO
      bio: "A classical violinist and booklover who turns ordinary evenings into candlelit stories.", // DEMO
      imageBase: "couple-anjali",
      imageAlt: "Illustrated moonlight portrait of Anjali in a shimmering lavender-pearl gown", // DEMO
    },
    taglineEn: "Two hearts, one timeless melody", // DEMO
    subtitleEn: "A celebration of vows, music, and midnight starlight", // DEMO
  },
  date: {
    weekday: "Sunday", // DEMO
    day: "14", // DEMO
    month: "February", // DEMO
    year: "2027", // DEMO
    muhurtham: "Auspicious Hour · 10:30 AM", // DEMO
    muhurthamShort: "10:30 AM", // DEMO
    targetIso: "2027-02-14T10:30:00+05:30", // DEMO
    letterGreeting: "Dearest Family & Friends", // DEMO
    letterBody:
      "With the blessings of our families and boundless joy in our hearts, we invite you to share the beginning of our forever.", // DEMO
  },
  vows3d: {
    eyebrow: "The Sacred Promise", // DEMO
    heading: "Two Lives, Intertwined in Gold", // DEMO
    body: "Forged in warmth and bound in devotion — scroll to witness the bands draw close, or move your cursor to admire the light across the gold.", // DEMO
    detailA: "14 · 02 · 2027", // DEMO
    detailB: "Kochi, India", // DEMO
  },
  story: [
    {
      chapter: "Chapter I",
      year: "2022", // DEMO
      title: "First Monsoon in Fort Kochi", // DEMO
      text: "A shared umbrella outside an old bookshop turned a sudden downpour into three hours of coffee and laughter.", // DEMO
    },
    {
      chapter: "Chapter II",
      year: "2024", // DEMO
      title: "Lanterns by the Backwaters", // DEMO
      text: "Across quiet evening waters, our families met for the first time over music, filter coffee, and endless stories.", // DEMO
    },
    {
      chapter: "Chapter III",
      year: "2026", // DEMO
      title: "Under Candlelit Skies", // DEMO
      text: "A handwritten note tucked inside a violin case asked the simplest question — and began this chapter.", // DEMO
    },
    {
      chapter: "Chapter IV",
      year: "2027", // DEMO
      title: "The Royal Celebration", // DEMO
      text: "Now we gather everyone we hold dear in Kochi to witness our vows and dance beneath the chandeliers.", // DEMO
    },
  ] satisfies StoryBeat[],
  events: [
    {
      id: "haldi",
      roman: "I",
      title: "Engagement & Haldi Eve", // DEMO
      subtitle: "Twilight Music & Blessings", // DEMO
      dateLabel: "Saturday, 13 Feb 2027", // DEMO
      timeLabel: "5:30 PM onwards", // DEMO
      venue: "Courtyard Pavilion, Grand Celebration Hall", // DEMO
      description:
        "An intimate evening of marigolds, acoustic strings, and warm family blessings by candlelight.", // DEMO
      icon: "diya",
      startIso: "2027-02-13T17:30:00+05:30", // DEMO
      endIso: "2027-02-13T21:30:00+05:30", // DEMO
    },
    {
      id: "ceremony",
      roman: "II",
      title: "The Wedding Ceremony", // DEMO
      subtitle: "Sacred Vows & Festive Feast", // DEMO
      dateLabel: "Sunday, 14 Feb 2027", // DEMO
      timeLabel: "10:30 AM · Feast follows", // DEMO
      venue: "Grand Celebration Hall, Kochi", // DEMO
      description:
        "Traditional wedding rituals accompanied by classical strings, followed by a celebratory afternoon feast.", // DEMO
      icon: "rings",
      startIso: "2027-02-14T10:30:00+05:30", // DEMO
      endIso: "2027-02-14T14:00:00+05:30", // DEMO
    },
    {
      id: "reception",
      roman: "III",
      title: "Moonlight Reception", // DEMO
      subtitle: "Dinner & First Dance", // DEMO
      dateLabel: "Sunday, 14 Feb 2027", // DEMO
      timeLabel: "7:00 PM onwards", // DEMO
      venue: "Royal Ballroom, Grand Celebration Hall", // DEMO
      description:
        "An evening under golden chandeliers with dinner, toasts, and dancing into the midnight sky.", // DEMO
      icon: "champagne",
      startIso: "2027-02-14T19:00:00+05:30", // DEMO
      endIso: "2027-02-14T23:00:00+05:30", // DEMO
    },
  ] satisfies EventItem[],
  venue: {
    name: "Grand Celebration Hall", // DEMO
    city: "Kochi, Kerala", // DEMO
    coordinates: "9.9816° N · 76.2750° E", // DEMO
    address: "Marine Drive Heritage Precinct, Kochi, Kerala 682031", // DEMO
    note: "Valet parking available at the main arched courtyard gate. Nearest metro: Maharaja's College (8 mins).", // DEMO
    mapsUrl: "https://maps.google.com/?q=Marine+Drive+Kochi+Kerala", // DEMO
    imageBase: "venue-map",
    imageAlt: "Illustrated architectural map of Grand Celebration Hall in Kochi, Kerala", // DEMO
  },
  gallery: [
    {
      id: "g1",
      baseName: "gallery-1",
      alt: "Grand midnight indigo ballroom with arched windows and golden candle glow", // DEMO
      caption: "Midnight Ballroom", // DEMO
      frame: "arch",
    },
    {
      id: "g2",
      baseName: "gallery-2",
      alt: "Golden brass oil lamps and jasmine garlands prepared for morning rituals", // DEMO
      caption: "Morning Blessings", // DEMO
      frame: "square",
    },
    {
      id: "g3",
      baseName: "gallery-3",
      alt: "Antique gold wedding rings resting on lavender silk ribbon with warm bokeh", // DEMO
      caption: "The Promise", // DEMO
      frame: "wide",
    },
    {
      id: "g4",
      baseName: "gallery-4",
      alt: "Cream invitation stationery with wax seal and lavender blossoms", // DEMO
      caption: "Written in Gold", // DEMO
      frame: "square",
    },
    {
      id: "g5",
      baseName: "gallery-5",
      alt: "Backwaters at dusk with warm lanterns reflecting on calm indigo water", // DEMO
      caption: "By the Water", // DEMO
      frame: "wide",
    },
    {
      id: "g6",
      baseName: "gallery-6",
      alt: "Grand chandelier ballroom tables set with ivory linen and taper candles", // DEMO
      caption: "The Evening Table", // DEMO
      frame: "tall",
    },
  ] satisfies GalleryItem[],
  rsvp: {
    whatsappNumber: "910000000000", // DEMO (+91 00000 00000)
    whatsappDisplay: "+91 00000 00000", // DEMO
    deadline: "Kindly respond by 20 January 2027", // DEMO
  },
  blessing: {
    families:
      "With warmth and blessings from the Menon & Nair families", // DEMO
    closingEn:
      "Your presence is the greatest gift we could ask for as we begin our life together.", // DEMO
    signOff: "With all our love, Aarav & Anjali", // DEMO
  },
} as const;
