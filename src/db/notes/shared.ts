/** সঙ্গে দেওয়া অধ্যায়-নোটের সিড-বর্ণনা */
export type NoteSeed = {
  /** app_seeds-এর চিহ্ন; একবার বসার পর আর হাত দেয় না */
  key: string;
  subject: string;
  /** খালি হলে পুরো ক্যাটাগরির নোট */
  topic: string;
  title: string;
  /** পরিচ্ছন্ন HTML */
  content: string;
};
