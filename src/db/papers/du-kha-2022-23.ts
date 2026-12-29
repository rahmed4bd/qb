/*
 * ঢাবি ‘খ’ ইউনিট ভর্তি পরীক্ষা ২০২২-২৩। সাইটের মালিকের দেওয়া মুদ্রিত প্রশ্নব্যাংকের ছবি থেকে
 * তোলা; ব্যাখ্যাগুলো ভাষা, সাহিত্য ও বিষয়ভিত্তিক তথ্যের ভাষায় লেখা।
 */
import { duKhaPaper, mcq, written, type Mcq, type Written } from "./shared";

const LIT = "পাঠ্য গদ্য ও কবিতা";
const GR = "ব্যাকরণ";

const BANGLA: Mcq[] = [
  ["‘ফেব্রুয়ারি ১৯৬৯’ কবিতায় একুশের চেতনার রং-", ["পীত", "নীল", "কালো", "লাল"], "d", "B", LIT, "ফেব্রুয়ারি ১৯৬৯", "শামসুর রাহমান লিখেছেন, ‘একুশের কৃষ্ণচূড়া আমাদের চেতনারই রং।’ কৃষ্ণচূড়ার রং লাল।"],
  ["“কেন কবি আজ এমন উন্মনা তুমি?”- এখানে ‘উন্মনা’ শব্দের ‘উৎ’ যে অর্থ বহন করে-", ["উঁচু", "নিচু", "ভিতর", "বাহির"], "d", "B", GR, "উপসর্গ", "উন্মনা = উৎ + মনা, অর্থাৎ যার মন বাইরে চলে গেছে (আনমনা)। তাই ‘উৎ’ এখানে ‘বাহির’ অর্থে।"],
  ["কোনটি শুদ্ধ নয়-", ["হরীতকী", "উষা", "উরু", "উচ্ছল"], "c", "B", GR, "বানান", "প্রশ্নটি ত্রুটিপূর্ণ, কারণ চারটি বানানই অভিধানসিদ্ধ। হরীতকী/হরিতকী—ভেষজ উদ্ভিদ ও তার ফল; উষা/ঊষা—রাত্রির অবসান ও সূর্যোদয়ের অব্যবহিত পূর্বক্ষণ, দুটিই বাংলা একাডেমির ব্যবহারিক বাংলা অভিধানে গ্রহণযোগ্য; উরু/ঊরু—কুঁচকি থেকে হাঁটু পর্যন্ত দেহাংশ, দুটিই অভিধানে গ্রহণযোগ্য; উচ্ছল—দোলায়িত, প্রাণবন্ত, হাসিখুশি, উথলে ওঠা বা স্ফীত।"],
  ["‘জাঁদরেল’ শব্দটি কোন ভাষা থেকে এসেছে?", ["ফারসি", "তুর্কি", "পর্তুগিজ", "ইংরেজি"], "d", "B", GR, "শব্দের উৎস", "ইংরেজি ‘General’ থেকে ‘জাঁদরেল’ শব্দটি এসেছে।"],
  ["সম্ + চয় = সঞ্চয়; এখানে ‘ম’ রূপান্তরিত হয়ে ‘ঞ’ হয়েছে। কারণ ‘চ’ _____ ধ্বনি।", ["তালব্য", "অঘোষ", "অল্পপ্রাণ", "স্পৃষ্ট"], "a", "B", GR, "সন্ধি", "‘ম’-এর পরে স্পর্শ ব্যঞ্জন থাকলে ‘ম’ সেই বর্গের নাসিক্য ধ্বনি হয়। ‘চ’ তালব্য ধ্বনি, তাই ‘ম’ হয়েছে তালব্য নাসিক্য ‘ঞ’।"],
  ["আভিধানিক ক্রম অনুসারে সাজানো শব্দগুচ্ছ-", ["আশা, আলো, আসমান", "অনেক, অতিশয়, অনাবিল", "ইলিশ, ইতিহাস, ইমারত", "উচ্চ, উট, উঠতি"], "d", "B", GR, "অভিধানক্রম", "উ-এর পরে ব্যঞ্জনবর্ণের ক্রম চ, ট, ঠ। তাই উচ্চ, উট, উঠতি সঠিক ক্রমে আছে।"],
  ["‘পর্বত’-এর সমার্থক শব্দ নয়-", ["মেদিনী", "শৈল", "অচল", "অদ্রি"], "a", "B", GR, "সমার্থক শব্দ", "‘মেদিনী’ অর্থ পৃথিবী। শৈল, অচল ও অদ্রি পর্বতের সমার্থক।"],
  ["‘বতোর দিনে মগরা-মগরা ধান আসে’- মোটা হরফে চিহ্নিত ‘মগরা-মগরা’ পদটি হলো-", ["সাপেক্ষ সর্বনাম", "ধ্বন্যাত্মক অব্যয়", "সমধাতুজ কর্ম", "বিশেষণের বিশেষণ"], "b", "B", GR, "পদ প্রকরণ", "শব্দজোড়টি পরিমাণবাচক বিশেষণ। কিন্তু অপশন বিবেচনায় ধ্বন্যাত্মক অব্যয়।"],
  ["“শনিতে সাত মঙ্গলে তিন, আর সব দিন দিন”। এটি-", ["বচন", "ছড়া", "ধাঁধা", "প্রবাদ"], "a", "B", LIT, "রেইনকোট", "এটি বৃষ্টি বিষয়ে প্রচলিত খনার বচন। ‘রেইনকোট’ গল্পে উদ্ধৃত হয়েছে।"],
  ["‘Copyright’-এর যথাযথ পরিভাষা-", ["স্বত্ব", "মালিকানা", "মেধাস্বত্ব", "গ্রন্থস্বত্ব"], "d", "B", GR, "পরিভাষা", "প্রচলিত পরিভাষা তালিকায় Copyright অর্থ গ্রন্থস্বত্ব।"],
  ["অব্যয়ীভাব সমাসের উদাহরণ-", ["প্রশিক্ষিত", "যথারীতি", "জনৈক", "সপ্তাহ"], "b", "B", "সমাস", "", "যথারীতি = রীতিকে অতিক্রম না করে। পূর্বপদ অব্যয় ‘যথা’-র অর্থই প্রধান। ‘সপ্তাহ’ দ্বিগু সমাস।"],
  ["‘আউলিয়া চাঁদ’ বাগধারার অর্থ-", ["পবিত্র তিথি", "হাতের নাগালে", "বিচলিত ব্যক্তি", "দুর্লভ বস্তু"], "c", "B", GR, "বাগধারা", "‘আউলিয়া চাঁদ’ বলতে অল্পেই আকুল বা বিচলিত হয় এমন ব্যক্তিকে বোঝায়।"],
  ["‘ইতিহাস বিষয়ে অভিজ্ঞ যিনি’-এর এককথায় প্রকাশিত রূপ-", ["ঐতিহাসিক", "ইতিহাসবেত্তা", "ইতিহাস বিশেষজ্ঞ", "ইতিহাস রচয়িতা"], "b", "B", GR, "বাক্য সংকোচন", "‘বেত্তা’ অর্থ যিনি জানেন। ‘ঐতিহাসিক’ বলতে ইতিহাস-সম্পর্কিত বা ইতিহাস রচয়িতাকে বোঝায়।"],
  ["‘লালসালু’ উপন্যাসে প্রদীপের আলোর সাথে তুলনা করা হয়েছে-", ["আওয়ালপুরের পির সাহেবকে", "রহিমাকে", "জমিলাকে", "মজিদকে"], "d", "B", LIT, "লালসালু", "আওয়ালপুরের পিরকে সূর্যের সঙ্গে আর তাঁর পাশে ম্লান হয়ে যাওয়া মজিদকে প্রদীপের আলোর সঙ্গে তুলনা করা হয়েছে।"],
  ["মৃত্যুকালে সিরাজের মুষ্টিবদ্ধ হাত কীসের প্রতীক?", ["প্রতিরোধের", "অন্তিম প্রচেষ্টার", "স্বদেশপ্রেমের", "আন্দোলনের"], "b", "B", LIT, "সিরাজউদ্‌দৌলা", "সিকান্‌দার আবু জাফরের ‘সিরাজউদ্‌দৌলা’ নাটকের শেষ দৃশ্যের প্রসঙ্গ। মৃত্যুমুখেও শেষ চেষ্টার প্রতীক এই মুষ্টিবদ্ধ হাত।"],
];

const ENGLISH: Mcq[] = [
  ["Fill in the gap: She has happily been married _____ the poet for the last ten years.", ["with", "by", "to", "into"], "c", "E", "Preposition", "", "‘be married to someone’ হলো সঠিক preposition।"],
  ["Fill in the gap: It was the first time that _____ the book.", ["I read", "I was reading", "I had read", "I have read"], "c", "E", "Tense", "", "‘It was the first time that’-এর পরে past perfect বসে।"],
  ["Fill in the gaps: The accident not only _____ his leg but also _____ his joints.", ["breaks, dislocate", "broke, dislocated", "broke, dislocating", "breaking, dislocating"], "b", "E", "Verb", "", "not only … but also দুই পাশে একই কাল (past) দরকার।"],
  ["Fill in the gap: I don’t mind _____ negative feedback if it is true.", ["accept", "accepting", "to accept", "of accepting"], "b", "E", "Gerund", "", "‘mind’-এর পরে gerund (verb + ing) বসে।"],
  ["Fill in the gap: You should not _____ at strangers that way.", ["stare", "glance", "see", "observe"], "a", "E", "Vocabulary", "", "‘stare at’ মানে একদৃষ্টে তাকিয়ে থাকা।"],
  ["Choose the best option to complete the sentence: The bus _____", ["arrived late this evening.", "arrived this evening late.", "was arrived late this evening.", "has arrived this evening late."], "a", "E", "Correct Sentence", "", "ক্রম হলো verb + manner (late) + time (this evening)। arrive-এর passive হয় না।"],
  ["Write the correct indirect speech: My grandfather said, “I will have a glass of milk at night.”", ["My grandfather said that he will have a glass of milk at night.", "My grandfather told that he can have a glass of milk at night.", "My grandfather said that he would have a glass of milk at night.", "My grandfather said that he might have a glass of milk at nights."], "c", "E", "Narration", "", "reporting verb past হলে will বদলে would হয়।"],
  ["Choose the correct sentence:", ["She felt humiliated at her own lack of insight.", "She feel humiliated at her own lack of insight.", "She feels humiliate at her own lack of insight.", "She feels humiliating on her own lack of insight."], "a", "E", "Correct Sentence", "", "‘felt humiliated at’ সঠিক গঠন। বাকিগুলোতে verb-এর রূপ ভুল।"],
  ["Because of its global status and colonial history, English is often considered to have _____.", ["monopoly", "hegemony", "sanctimony", "equanimity"], "b", "E", "Vocabulary", "", "Hegemony অর্থ আধিপত্য।"],
  ["Which of the following uses of the preposition ‘but’ is correct?", ["I am sure no one but he would do such a thing.", "He does not seem to be interested in anything but play with toys.", "I cannot but to admire the beauty of the mountain summit.", "There is no alternative but to walk all the way home."], "a", "E", "Preposition", "", "‘But’ ব্যবহৃত হয়েছে ‘ছাড়া’ অর্থে। ‘No one but he would do such a thing’ বাক্যটি সঠিক। ‘There is no alternative but to walk all the way home’ বাক্যটিও ব্যাকরণসম্মত; এখানে ‘but’ অর্থ ‘ছাড়া’ এবং পরে to-infinitive বসেছে। ‘Anything but play’ ও ‘cannot but to admire’ বাক্যগুলো ভুল।"],
  ["Find the correct sentence:", ["How long have you been here for?", "I have known him for the beginning of the year.", "They have known each other since six months.", "This is the worst tsunami since ten years."], "a", "E", "Correct Sentence", "", "সময়ের শুরু বোঝাতে since, ব্যাপ্তি বোঝাতে for বা in বসে। বাকি তিনটিতে এই ব্যবহার উল্টে গেছে।"],
  ["Which of the following sentences has an adverb in it?", ["I was delighted to see them happy.", "He told me that he was going on a tour.", "I love slow paced music.", "And they lived happily ever after."], "d", "E", "Parts of Speech", "", "‘happily’ lived ক্রিয়াকে বিশেষিত করছে, তাই adverb।"],
  ["The synonym of the word ‘Progress’ is —", ["Performance", "Regression", "Advancement", "Enhancement"], "c", "E", "Synonym", "", "Progress ও advancement: অগ্রগতি।"],
  ["Find the correctly spelt word:", ["Nausea", "Spacesuite", "Mandetory", "Diseminate"], "a", "E", "Spelling", "", "Nausea শুদ্ধ। অন্যগুলোর শুদ্ধ রূপ: spacesuit, mandatory, disseminate।"],
  ["Identify the type of sentence: “So let freedom ring from the prodigious hilltops of New Hampshire.”", ["Declarative", "Imperative", "Compound", "Complex"], "b", "E", "Sentence Type", "", "‘Let’ দিয়ে আহ্বান বা অনুরোধ বোঝালে imperative sentence।"],
];

const GENERAL: Mcq[] = [
  ["জাতির পিতা বঙ্গবন্ধু শেখ মুজিবুর রহমান সম্প্রতি যে পুরস্কারে ভূষিত হয়েছেন-", ["ম্যাগসেসে পুরস্কার", "সার্ক লিটারেচার অ্যাওয়ার্ড", "ভারতরত্ন পুরস্কার", "মিলেনিয়াম শান্তি পুরস্কার"], "b", "BD", "পুরস্কার", "", "বঙ্গবন্ধু শেখ মুজিবুর রহমান ২০২৩ সালে Foundation of SAARC Writers and Literature (FOSWAL)-এর SAARC Literary Award পেয়েছেন।"],
  ["২০২৬ সালের ফিফা বিশ্বকাপ ফুটবল কয়টি দেশে অনুষ্ঠিত হবে?", ["১টি", "২টি", "৩টি", "৪টি"], "c", "IN", "খেলাধুলা", "", "যুক্তরাষ্ট্র, কানাডা ও মেক্সিকো, এই তিন দেশ যৌথ আয়োজক।"],
  ["‘মাস্টারদা’ সূর্য সেন যে আন্দোলনের সঙ্গে যুক্ত ছিলেন-", ["স্বদেশি", "তেভাগা", "টংক", "ভারতছাড়"], "a", "BD", "ইতিহাস", "ব্রিটিশ আমল", "তিনি ব্রিটিশবিরোধী সশস্ত্র বিপ্লবী ধারার নেতা; ১৯৩০ সালে চট্টগ্রাম অস্ত্রাগার দখল অভিযান পরিচালনা করেন।"],
  ["স্মার্ট বাংলাদেশের চারটি স্তম্ভ হলো-", ["স্মার্ট জাতি, স্মার্ট সরকার, স্মার্ট অর্থনীতি, স্মার্ট সমাজ", "স্মার্ট জাতি, স্মার্ট প্রশাসন, স্মার্ট অর্থনীতি, স্মার্ট সমাজ", "স্মার্ট প্রযুক্তি, স্মার্ট সরকার, স্মার্ট রাষ্ট্র, স্মার্ট সমাজ", "স্মার্ট নাগরিক, স্মার্ট সরকার, স্মার্ট অর্থনীতি, স্মার্ট সমাজ"], "d", "BD", "সরকার ও প্রশাসন", "", "ঘোষিত চার স্তম্ভ: স্মার্ট সিটিজেন, স্মার্ট গভর্নমেন্ট, স্মার্ট ইকোনমি ও স্মার্ট সোসাইটি।"],
  ["যে প্রতিষ্ঠান ৩ বার শান্তিতে নোবেল পুরস্কার পেয়েছে-", ["আইসিআরসি", "ইউএনএইচসিআর", "ইউনিসেফ", "আইওএম"], "a", "IN", "পুরস্কার", "", "আন্তর্জাতিক রেডক্রস কমিটি (ICRC) ১৯১৭, ১৯৪৪ ও ১৯৬৩ সালে শান্তিতে নোবেল পায়।"],
  ["সার্কভুক্ত কোন দেশে জনসংখ্যা বৃদ্ধির হার সর্বাধিক?", ["মালদ্বীপ", "ভারত", "আফগানিস্তান", "বাংলাদেশ"], "c", "IN", "জনসংখ্যা", "", "সার্কভুক্ত দেশগুলোর মধ্যে আফগানিস্তানের জনসংখ্যা বৃদ্ধির হার সবচেয়ে বেশি।"],
  ["বাংলাদেশ-ভারত মৈত্রী পাইপলাইন _____ থেকে _____ পর্যন্ত বহমান।", ["কলকাতা, বেনাপোল", "শিলিগুড়ি, পার্বতীপুর", "জলপাইগুড়ি, সৈয়দপুর", "কোচবিহার, পাটগ্রাম"], "b", "BD", "অবকাঠামো", "", "ভারতের শিলিগুড়ি থেকে দিনাজপুরের পার্বতীপুরে ডিজেল আসে; ২০২৩ সালের মার্চে চালু হয়।"],
  ["২০২২ সালে কোন দেশ জাতিসংঘের শান্তিরক্ষা মিশনের সভাপতি নির্বাচিত হয়?", ["ফিলিপাইন", "শ্রীলংকা", "ভারত", "বাংলাদেশ"], "d", "IN", "জাতিসংঘ", "", "জাতিসংধের Peacebuilding Commission-এর সভাপতি হিসেবে বাংলাদেশ নির্বাচিত হয়। Peacekeeping Mission এবং Peacebuilding Commission আলাদা সংস্থা।"],
  ["হেক্সাডেসিমেলের ভিত্তি হচ্ছে-", ["৮", "১০", "১২", "১৬"], "d", "IT", "সংখ্যা পদ্ধতি", "", "হেক্সাডেসিমেলে ১৬টি প্রতীক: ০-৯ এবং A-F।"],
  ["বাংলাদেশে হাজং নৃগোষ্ঠীর বাস _____।", ["নেত্রকোণায়", "রংপুরে", "সিলেটে", "বান্দরবানে"], "a", "BD", "জনগোষ্ঠী", "", "হাজংদের প্রধান বসতি নেত্রকোণাসহ বৃহত্তর ময়মনসিংহের সীমান্ত অঞ্চলে।"],
  ["দ্য ওয়ার্ল্ড ডেভেলপমেন্ট রিপোর্ট প্রকাশ করে-", ["ব্যাংক অব আমেরিকা", "ইউএনডিপি", "বিশ্বব্যাংক", "আইএমএফ"], "c", "IN", "সূচক ও প্রতিবেদন", "", "World Development Report বিশ্বব্যাংকের বার্ষিক প্রকাশনা। ইউএনডিপি প্রকাশ করে Human Development Report।"],
  ["ঢাকা বিশ্ববিদ্যালয়ে শতবর্ষের প্রথম গবেষণা-প্রকাশনা মেলা অনুষ্ঠিত হয় _____ সালে।", ["২০২২", "২০২১", "২০২০", "২০১৯"], "a", "BD", "ঢাকা বিশ্ববিদ্যালয়", "", "ঢাকা বিশ্ববিদ্যালয়ের শতবর্ষপূর্তি উপলক্ষ্যে ২২–২৩ অক্টোবর ২০২২ তারিখে প্রথম গবেষণা-প্রকাশনা মেলা অনুষ্ঠিত হয়।"],
  ["মাথাপিছু মোট জাতীয় আয়ের ভিত্তিতে নিচের কোনটি উচ্চ আয়ের দেশ নয়?", ["কানাডা", "নরওয়ে", "চীন", "জাপান"], "c", "IN", "অর্থনীতি", "", "বিশ্বব্যাংকের শ্রেণিবিভাগে চীন উচ্চ-মধ্যম আয়ের দেশ।"],
  ["জনশুমারি ২০২২ অনুযায়ী বাংলাদেশে নারীর সংখ্যা মোট জনসংখ্যার _____।", ["৪৯.৮৪%", "৪৯.৫১%", "৫০.৪৩%", "৫১.০২%"], "c", "BD", "জনসংখ্যা", "", "বাংলাদেশ পরিসংখ্যান ব্যুরোর (BBS) সংশোধিত জনশুমারি প্রতিবেদনে নারীর সংখ্যা ৫০.৪৩%, পুরুষের ৪৯.৫১% এবং তৃতীয় লিঙ্গের ০.০১%।"],
  ["বিশ্বে সবচেয়ে বেশি পেট্রোলিয়াম উৎপাদন করে যে দেশ-", ["যুক্তরাষ্ট্র", "ইংল্যান্ড", "সৌদি আরব", "ইরান"], "a", "IN", "অর্থনীতি", "", "যুক্তরাষ্ট্র বিশ্বের সর্বোচ্চ তেল উৎপাদনকারী দেশ।"],
  ["ন্যানো পার্টিকেলের আকৃতিসীমা _____ ন্যানোমিটার।", ["১-১০০", "১০-১০০", "১-১০", "১-১০০০"], "a", "IN", "বিজ্ঞান ও প্রযুক্তি", "", "সাধারণ সংজ্ঞায় ১ থেকে ১০০ ন্যানোমিটার আকারের কণা ন্যানো পার্টিকেল।"],
  ["রেনেসাঁ যুগের দার্শনিক হলেন _____।", ["বার্ট্রান্ড রাসেল", "কার্ল মার্কস", "নিকোলো ম্যাকিয়াভেলি", "ভলতেয়ার"], "c", "IN", "তত্ত্ব ও মতবাদ", "", "ম্যাকিয়াভেলি (১৪৬৯-১৫২৭) ইতালীয় রেনেসাঁর চিন্তাবিদ; তাঁর বিখ্যাত গ্রন্থ ‘The Prince’।"],
  ["ন্যাটো সদস্যভুক্ত দেশ হলো-", ["আয়ারল্যান্ড", "সুইডেন", "ফিনল্যান্ড", "স্কটল্যান্ড"], "c", "IN", "আন্তর্জাতিক সংস্থা", "", "ফিনল্যান্ড ২০২৩ সালের ৪ এপ্রিল এবং সুইডেন ২০২৪ সালের ৭ মার্চ ন্যাটোর সদস্য হয়। ২০২৩ সালের প্রশ্নের সময় ফিনল্যান্ড সদস্য ছিল; বর্তমানে দুটি দেশই ন্যাটোর সদস্য।"],
  ["অ্যাকাডেমি অ্যাওয়ার্ডস ২০২৩-এ বিজয়ী শ্রেষ্ঠ চলচ্চিত্র হলো-", ["Everything Everywhere All at Once", "The Whale", "RRR", "Women Talking"], "a", "IN", "পুরস্কার", "", "২০২৪ সালের আসরে শ্রেষ্ঠ চলচ্চিত্র হয় ‘Oppenheimer’।"],
  ["সদ্য মেরিলিবোন ক্রিকেট ক্লাবের সাম্মানিক জীবন-সদস্যপদ লাভ করেছেন যে ক্রিকেটার-", ["সাকিব আল হাসান", "মুশফিকুর রহিম", "মাশরাফি বিন মুর্তজা", "লিটন দাস"], "c", "BD", "খেলাধুলা", "", "২০২৩ সালে এমসিসি মাশরাফি বিন মুর্তজাকে আজীবন সম্মানসূচক সদস্যপদ দেয়।"],
  ["তিস্তা, মহানন্দা ও জাদুকাটা নদীগুলো-", ["আন্তঃসীমান্ত নদী", "পাহাড়ি নদী", "মেঘনার উপনদী", "নুড়িবাহী নদী"], "a", "BD", "ভূগোল", "", "তিনটি নদীই ভারত থেকে বাংলাদেশে প্রবেশ করেছে।"],
  ["সূচনাকালে বাংলা নববর্ষের সঙ্গে সবচেয়ে নিবিড় সম্পর্ক ছিল-", ["সংস্কৃতির", "ব্যবসার", "কৃষির", "রাজনীতির"], "c", "BD", "সংস্কৃতি", "", "ফসল কাটার মৌসুমের সঙ্গে মিলিয়ে খাজনা আদায়ের সুবিধার জন্য বাংলা সনের প্রচলন হয়।"],
  ["‘নবান্ন’ কার চিত্রকর্ম?", ["জয়নুল আবেদিন", "কামরুল হাসান", "এস. এম. সুলতান", "মোহাম্মদ কিবরিয়া"], "a", "BD", "শিল্পকলা", "", "‘নবান্ন’ (১৯৬৯) শিল্পাচার্য জয়নুল আবেদিনের দীর্ঘ স্ক্রল চিত্র।"],
  ["যক্ষ্মার জন্য যে টিকা দেওয়া হয়-", ["বিসিজি", "ওপিভি", "এমআর", "টিটি"], "a", "BD", "স্বাস্থ্য", "", "BCG (Bacillus Calmette–Guérin) যক্ষ্মার টিকা।"],
  ["সুশাসনের মূলনীতি হলো-", ["জবাবদিহিতা", "সামাজিক সাম্য", "নাগরিক অধিকার", "নাগরিক ক্ষমতায়ন"], "a", "BD", "সুশাসন", "", "জবাবদিহিতা, স্বচ্ছতা, আইনের শাসন ও অংশগ্রহণ সুশাসনের মূল উপাদান।"],
  ["দেশের কৃষিভিত্তিক ইপিজেড কোথায় অবস্থিত?", ["ঢাকা", "ভোলা", "সিলেট", "নীলফামারী"], "d", "BD", "অর্থনীতি ও পরিকল্পনা", "", "উত্তরা রপ্তানি প্রক্রিয়াকরণ অঞ্চল (Uttara EPZ) নীলফামারী জেলায় অবস্থিত; এটি ২০০১ সালে প্রতিষ্ঠিত হয়।"],
  ["মাতারবাড়ি বিদ্যুৎকেন্দ্রের কাঁচামাল হলো-", ["পানি", "গ্যাস", "ইউরেনিয়াম", "কয়লা"], "d", "BD", "অবকাঠামো", "", "কক্সবাজারের মহেশখালীর মাতারবাড়ি কয়লাভিত্তিক বিদ্যুৎকেন্দ্র।"],
  ["একটি বিশ্ববিদ্যালয়ে বিভিন্ন ভবনের ল্যানগুলোকে যুক্ত করতে ব্যবহৃত হয় _____।", ["ওয়ান (WAN)", "ক্যান (CAN)", "ম্যান (MAN)", "প্যান (PAN)"], "b", "IT", "নেটওয়ার্ক", "", "CAN (Campus Area Network) একই ক্যাম্পাসের একাধিক ল্যান যুক্ত করে।"],
  ["বাংলাদেশ জাতীয় সংসদের সুবর্ণজয়ন্তীর সাল-", ["২০২১", "২০২২", "২০২৩", "২০২৪"], "c", "BD", "সরকার ও প্রশাসন", "", "প্রথম জাতীয় সংসদের অধিবেশন বসে ১৯৭৩ সালের ৭ এপ্রিল; ৫০ বছর পূর্ণ হয় ২০২৩ সালে।"],
  ["মুক্তিযুদ্ধের স্মৃতিবিজড়িত তেলিয়াপাড়া যে জেলায় অবস্থিত-", ["সিলেট", "হবিগঞ্জ", "মৌলভীবাজার", "সুনামগঞ্জ"], "b", "BD", "মুক্তিযুদ্ধ", "", "হবিগঞ্জের মাধবপুরের তেলিয়াপাড়া চা-বাগানে ১৯৭১ সালের ৪ এপ্রিল সেনা কর্মকর্তাদের ঐতিহাসিক বৈঠক হয়।"],
];

const PASSAGE = `নিচের গদ্যাংশটি পড়ে প্রদত্ত প্রশ্নগুলোর (ক-ঙ) উত্তর দাও:
মানব-কল্যাণ অলৌকিক কিছু নয়- এ এক জাগতিক মানবধর্ম। তাই এর সাথে মানব-মর্যাদার তথা Human dignity-র সম্পর্ক অবিচ্ছেদ্য। আজ পৃথিবীর দিকে তাকিয়ে দেখলে কী দেখতে পাই? দেখতে পাই দুস্থ, অবহেলিত, বাস্তুহারা, স্বদেশ-বিতাড়িত মানুষের সংখ্যা দিন দিনই বেড়ে চলেছে। সে সঙ্গে বৃদ্ধি পেয়েছে রিলিফ, রিহেবিলিটেশন ইত্যাদি শব্দের ব্যাপক প্রয়োগ। রেডক্রস ইত্যাদি সেবাধর্মী সংস্থার সংখ্যা বৃদ্ধিই কি প্রমাণ করে না মানব-কল্যাণ কথাটা স্রেফ মানব-অপমানে পরিণত হয়েছে? মানুষের স্বাভাবিক অধিকার আর মর্যাদার স্বীকৃতি আর প্রতিষ্ঠা ছাড়া মানব-কল্যাণ মানব-অপমানে পরিণত না হয়ে পারে না।
কালের বিবর্তনে আমরা এখন আর tribe বা গোষ্ঠীবদ্ধ জীব নই – বৃহত্তর মানবতার অংশ। তাই Go of humanity-কে বিচ্ছিন্ন বিক্ষিপ্ত কিংবা খণ্ডিতভাবে দেখা বা নেওয়া যায় না। তেমনি নেওয়া যায় না তার কল্যাণকর্মকেও খণ্ডিত করে। দেখতে মানুষও অন্য একটা প্রাণী মাত্র, কিন্তু ভেতরে মানুষের মধ্যে রয়েছে এক অসীম ও অনন্ত সম্ভাবনার বীজ। যে সম্ভাবনার স্ফুরণ-স্ফুটনের সুযোগ দেওয়া, ক্ষেত্র রচনা আর তাতে সাহায্য করাই শ্রেষ্ঠতম মানব-কল্যাণ।
(ক) মানব কল্যাণের সঙ্গে মানব-মর্যাদার সম্পর্ক কেন অবিচ্ছেদ্য?
(খ) গদ্যাংশটিতে ব্যবহৃত ‘কী’ এবং ‘কি’-এর অর্থগত ও ব্যাকরণগত পার্থক্য কর।
(গ) ‘অসীম’ ও ‘অনন্ত সম্ভাবনা’ পদবন্ধের প্রাসঙ্গিকতা ও তাৎপর্য সংক্ষেপে লেখ।
(ঘ) গদ্যাংশটিতে ব্যবহৃত ইংরেজি শব্দের তালিকা তৈরি কর।
(ঙ) গদ্যাংশটিতে প্রকাশিত বক্তব্যের সারাংশ দুটি বাক্যে লেখ।`;

const PASSAGE_ANSWER = `(ক) মানব-কল্যাণ অলৌকিক কিছু নয়। বরং এটি পৃথিবীব্যাপী বিদ্যমান মানুষের একটি স্বাভাবিক ধর্ম। পৃথিবী জুড়ে প্রতিটি মানুষের অধিকার রয়েছে তার মৌলিক চাহিদা পূরণ করার। কিন্তু কোনো কারণে সে তা করতে ব্যর্থ হলে তাকে মানব-কল্যাণের নামে দান-খয়রাত করে নয়, বরং তার মর্যাদা বৃদ্ধির উপায় বের করে সাহায্য করতে হবে। কেননা, মানব-কল্যাণের নামে দান-খয়রাত করা মনুষ্যত্বের মর্যাদার লঙ্ঘন। আর তাই মানব-কল্যাণ ও মানব মর্যাদার সম্পর্ক অবিচ্ছেদ্য।

(খ) ‘কি’ সাধারণত হ্যাঁ-বোধক ও না-বোধক প্রশ্নের ক্ষেত্রে ব্যবহার করা হয়। যেমন, ‘তুমি কি ভাত খেয়েছো?’ অপরদিকে ‘কী’ সাধারণত বর্ণনামূলক প্রশ্নে ব্যবহৃত হয়। এখানে যখন প্রশ্ন করা হচ্ছে ‘কী দেখতে পাই?’ তখন এর উত্তর ‘হ্যাঁ’ বা ‘না’ দ্বারা দিতে পারি না। সর্বনাম, বিশেষণ, ক্রিয়াবিশেষণ ও যোজক পদরূপে ‘কী’ ঈ-কার দিয়ে লেখা হয়, আর ‘কি’ অব্যয় পদরূপে ব্যবহৃত হয়।

(গ) ‘অসীম’ ও ‘অনন্ত সম্ভাবনা’ পদবন্ধ দ্বারা মানুষের মাঝে বিদ্যমান অশেষ ও সীমাহীন কল্যাণ কার্য সম্পাদনের সম্ভাবনার দিকটির প্রতি ইঙ্গিত করা হয়েছে। দেখতে আর দশটা সাধারণ প্রাণীর মতো হলেও মানুষ সমাজবদ্ধ জীব। গোষ্ঠীবদ্ধ জীবনের সীমা পেরিয়ে তারা এখন বৃহত্তর মানবতার অংশ। এই বৃহত্তর গোষ্ঠীর ঐক্যবদ্ধ প্রচেষ্টায় অসাধ্য সাধন ও বৃহত্তর মানব-কল্যাণ করা সম্ভব, তাই পদবন্ধটির ব্যবহার প্রাসঙ্গিক ও যৌক্তিক।

(ঘ) Human, Dignity, রিলিফ, রিহেবিলিটেশন, রেডক্রস, Tribe, Go of humanity।

(ঙ) দান-খয়রাতকে মানব-কল্যাণ মনে করায় এবং মানব-মর্যাদা সম্পর্কে অসচেতনতার কারণে মানব-কল্যাণের মতো মহৎ কর্ম মানব-অপমানের হাতিয়ারে পরিণত হয়েছে। বৃহত্তর মানব-গোষ্ঠীর ঐক্যবদ্ধ প্রচেষ্টাই পারে মানুষের মর্যাদা অক্ষুণ্ণ রেখে মানব-কল্যাণ সাধন করতে।`;

const POEM = `সারমর্ম লেখ:
তোমার মাপে হয়নি সবাই
তুমিও হওনি সবার মাপে
তুমি মর কারো ঠেলায়
কেউ-বা মরে তোমার চাপে।
তবু ভেবে দেখতে গেলে
এমনি কীসের টানাটানি,
তেমন করে হাত বাড়ালে
সুখ পাওয়া যায় অনেকখানি।
আকাশ তবু সুনীল থাকে
মধুর থাকে ভোরের আলো,
মরণ এলে হঠাৎ দেখি
মরার চেয়ে বাঁচাই ভালো।`;

const CORRECTION = `বানান ভুল ও বাক্যের অসংগতি দূর করে বাক্যগুলো আবার লেখ:
(ক) এই সব মানুষগুলো আজ উদ্বাস্তু জীবন কাটিয়েছে।
(খ) মুর্খ লোকদের দূর্গতির সীমা থাকে না।
(গ) তাহার জন্য অপেক্ষা করা মোটেও সমীচিন হবে না।
(ঘ) তোমার অসৌজন্যে তিনি ব্যাথিত হয়েছে।
(ঙ) তুমি কী ধৈর্য ধারণ করতে পারছ না।`;

const BANGLA_WRITTEN: Written[] = [
  [PASSAGE, PASSAGE_ANSWER, 10, "B", "লিখিত", "অনুধাবন", ""],
  [POEM, "এই পৃথিবীতে কেউই ধন-সম্পত্তি, সম্মান-প্রতিপত্তিতে একজন আরেকজনের সমান নয়। এই কঠিন সত্য না মানলে জীবন ব্যর্থতায় পর্যবসিত হবে। জীবনে অনেক বাধা-বিপত্তি আসবে, কেননা ভালো-মন্দ, সুখ-দুঃখ এসবই মানব অস্তিত্বের সঙ্গে নিবিড়ভাবে সংযুক্ত। যারা এই দুঃখ, ব্যর্থতা, অমঙ্গলকে মেনে নিয়ে সামনের দিকে এগিয়ে যাবে তাদের জীবনেই সার্থকতা নিহিত।", 5, "B", "লিখিত", "সারমর্ম", ""],
  [CORRECTION, `(ক) এই মানুষগুলো আজ উদ্‌বাস্তু জীবন কাটাচ্ছে।
(খ) মূর্খ লোকদের দুর্গতির সীমা থাকে না।
(গ) তার জন্য অপেক্ষা করা মোটেও সমীচীন হবে না।
(ঘ) তোমার অসৌজন্যে তিনি ব্যথিত হয়েছেন।
(ঙ) তুমি কি ধৈর্য ধারণ করতে পারছ না?`, 5, "B", "লিখিত", "শুদ্ধিকরণ", ""],
];

const ENGLISH_WRITTEN: Written[] = [
  [
    "Write a short paragraph on: Tertiary Level Education in Bangladesh",
    `Tertiary Level Education in Bangladesh

Tertiary level education in Bangladesh has witnessed significant growth and development in recent years. With a strong emphasis on expanding access to higher education, the government has taken various initiatives to enhance the quality and reach of tertiary education across the country. Bangladesh boasts a diverse range of universities, both public and private, offering a wide array of academic programs and disciplines. The higher education sector has witnessed advancements in infrastructure, research capabilities, and teaching methodologies. Additionally, there has been a growing focus on promoting technical and vocational education to meet the demands of a rapidly evolving job market. Moreover, universities have a way to access pragmatic knowledge by providing an opportunity to mix with students of diverse communities thronged the country. Tertiary level institutions in Bangladesh strive to foster innovation, critical thinking, and global engagement among students, equipping them with the necessary skills and knowledge to contribute to the nation's development. Despite challenges, tertiary education in Bangladesh is making notable strides in providing accessible and quality education to its growing student population.`,
    10, "E", "Writing", "Paragraph", "",
  ],
  [
    "Explain the following statement in 5 sentences: “While adolescence is a time of tremendous growth and potential, it is also a time of considerable risks.”",
    "Explanation: The above quoted sentence is taken from a report published by WHO (World Health Organization) on Adolescence. The statement is made to assert the fact that despite being a period which brings key developments like physical and sexual maturation, development of identity etc., adolescence asserts powerful influence on individuals producing considerable risks. In this period, adolescents feel pressure to use intoxicating substances like alcohol, drugs, cigarettes and other addictive things. Social contexts also influence to be independent and initiate sexual relationships which sometimes result in unintended pregnancies and sexually transmitted infections like HIV (Human Immunodeficiency Virus). Moreover, for these problems, adolescents often face a wide range of adjustment and mental health problems.",
    5, "E", "Writing", "Explanation", "",
  ],
  [
    `Write meaningful sentences of your own with each of the following words:
Noteworthy, Generosity, Mandatory, Performance, Endangered`,
    `Noteworthy: I saw a noteworthy change in the function which can cause significant shift.
Generosity: Her generosity touched my heart.
Mandatory: Mandatory measures should be taken to cure the problems.
Performance: They need to prove their performance up to the mark in order to be selected.
Endangered: Nowadays, many endangered species are seen around the world.`,
    5, "E", "Writing", "Sentence Making", "",
  ],
];

export const DU_KHA_2022 = duKhaPaper("du-kha-2022-23", "২০২২-২৩", 2022, [
  { name: "বাংলা", questions: BANGLA.map(mcq) },
  { name: "English", questions: ENGLISH.map(mcq) },
  { name: "সাধারণ জ্ঞান", questions: GENERAL.map(mcq) },
  { name: "বাংলা (লিখিত)", questions: BANGLA_WRITTEN.map(written) },
  { name: "English (Written)", questions: ENGLISH_WRITTEN.map(written) },
]);
