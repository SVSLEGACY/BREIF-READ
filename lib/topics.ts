import type { Priority, ProjectType, Topic } from "./types";

export const TYPE_LABEL: Record<ProjectType, string> = {
  website: "Website", ecommerce: "Online store", portfolio: "Portfolio site", app: "App",
  design: "Logo / design", video: "Video", other: "Other project",
};

interface TopicInfo { label: string; priority: Priority; question: string; options?: string[] }

export const TOPIC_INFO: Record<Topic, TopicInfo> = {
  pages: {
    label: "Pages / sections",
    priority: "High",
    question: "Which pages or sections do you need (for example Home, About, Menu, Contact)?",
    options: ["1 landing page", "Home, About, Services, Contact", "5-8 custom pages", "Not sure"],
  },
  features: {
    label: "Features / functions",
    priority: "High",
    question: "What must it be able to do (for example online ordering, contact form, login)?",
    options: ["Contact form + WhatsApp", "Booking / appointments", "Login + dashboard", "Not sure"],
  },
  content: { label: "Content (text, photos, logo)", priority: "Medium", question: "Who will provide the text, photos and logo, and by when?", options: ["I will provide everything", "You write it", "A mix of both", "Not sure"] },
  design: { label: "Look and style", priority: "Medium", question: "What style do you want?", options: ["Minimal", "Bold", "Playful", "Match a site I will share", "Not sure"] },
  deadline: {
    label: "Deadline",
    priority: "High",
    question: "What is the exact deadline date, and is it fixed?",
    options: ["Within 1 week", "Within 2 weeks", "Within 1 month", "Fixed date I will share", "Not sure"],
  },
  budget: {
    label: "Budget",
    priority: "High",
    question: "What is your budget, even as a range?",
    options: ["Under Rs 25,000", "Rs 25,000 - 60,000", "Above Rs 60,000", "A fixed amount I will share", "Not sure"],
  },
  hosting: { label: "Hosting and domain", priority: "Medium", question: "Do you already have a domain and hosting, or should they be set up?", options: ["I have both", "Need both", "Have a domain only", "Not sure"] },
  platform: { label: "Platform / where it runs", priority: "Medium", question: "Where should it run or be published (Android, iPhone, web, a video platform)?", options: ["Android", "iPhone", "Web", "Not sure"] },
  revisions: { label: "Revisions", priority: "Medium", question: "How many rounds of changes are included?", options: ["1 round", "2 rounds", "3 rounds", "Not sure"] },
  done: { label: "Definition of done", priority: "High", question: "How will we both know the project is finished and accepted?", options: ["When I approve the final version", "When all listed features work", "Not sure"] },
  audience: {
    label: "Target audience",
    priority: "Low",
    question: "Who are the main users or customers?",
    options: ["Local customers", "Online consumers (B2C)", "Businesses (B2B)", "Not sure"],
  },
  deliverables: {
    label: "Final files / deliverables",
    priority: "High",
    question: "Which files or formats do you need delivered (for example PNG, SVG, PDF, MP4)?",
    options: ["Live deployed site", "PNG, SVG & source files", "Figma design + code", "Not sure"],
  },
  products: {
    label: "Products / catalogue",
    priority: "High",
    question: "Roughly how many products will be listed, and who supplies the photos and descriptions?",
    options: ["Up to 25 products", "25-100 products", "100+ products", "Not sure"],
  },
  payments: { label: "Payment methods", priority: "High", question: "Which payment methods should customers be able to use?", options: ["UPI", "Cards", "Cash on delivery", "Not sure"] },
  other: { label: "Other details", priority: "Low", question: "Is there anything else we should know?" },
};

/** The decisions every request of this type should settle. */
export const CHECKLISTS: Record<ProjectType, Topic[]> = {
  website: ["pages", "features", "content", "design", "deadline", "budget", "hosting", "revisions", "done"],
  ecommerce: ["products", "payments", "features", "content", "design", "deadline", "budget", "hosting", "revisions", "done"],
  portfolio: ["pages", "content", "design", "deadline", "budget", "hosting", "revisions", "done"],
  app: ["features", "platform", "audience", "design", "deadline", "budget", "hosting", "revisions", "done"],
  design: ["deliverables", "design", "content", "deadline", "budget", "revisions", "done"],
  video: ["deliverables", "content", "design", "platform", "deadline", "budget", "revisions", "done"],
  other: ["features", "content", "deadline", "budget", "revisions", "done"],
};

export const PRIORITY_ORDER: Record<Priority, number> = { High: 0, Medium: 1, Low: 2 };
