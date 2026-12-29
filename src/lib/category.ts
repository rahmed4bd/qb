import type { FormTaxonomy } from "@/lib/taxonomy";

/** 0 = বাছাই হয়নি, NEW = তালিকায় নেই, নতুন নাম লেখা হচ্ছে */
export const NEW = -1;

export type CategoryValue = {
  subjectId: number;
  topicId: number;
  topicName: string;
  subTopicId: number;
  subTopicName: string;
};

export const NO_CATEGORY: CategoryValue = {
  subjectId: 0,
  topicId: 0,
  topicName: "",
  subTopicId: 0,
  subTopicName: "",
};

/** সার্ভারে পাঠানোর রূপ: ক্যাটাগরির আইডি, আর সাব-ক্যাটাগরি ও টপিকের নাম */
export function categoryPayload(value: CategoryValue, taxonomy: FormTaxonomy) {
  const subject = taxonomy.subjects.find((s) => s.id === value.subjectId);
  const topic = subject?.topics.find((t) => t.id === value.topicId);
  const subTopic = topic?.children.find((c) => c.id === value.subTopicId);
  return {
    subjectId: value.subjectId,
    topic: value.topicId === NEW ? value.topicName.trim() : (topic?.name ?? ""),
    subTopic: value.subTopicId === NEW ? value.subTopicName.trim() : (subTopic?.name ?? ""),
  };
}

/** ‘নতুন’ বেছে নাম না লিখলে সেটি চুপচাপ বাদ না দিয়ে জানানো */
export function categoryProblem(value: CategoryValue): Record<string, string> {
  if (value.topicId === NEW && !value.topicName.trim()) {
    return { topic: "নতুন সাব-ক্যাটাগরির নাম লিখুন।" };
  }
  if (value.subTopicId === NEW && !value.subTopicName.trim()) {
    return { subTopic: "নতুন টপিকের নাম লিখুন।" };
  }
  return {};
}
