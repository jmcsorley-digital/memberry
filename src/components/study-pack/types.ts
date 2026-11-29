export type StudyQuestion = {
  id: string;
  question_text: string;
  answer: string;
  talking_point: string | null;
  choices: string[] | null;
  correct_index: number | null;
};

export type StudyVideo = {
  id: string;
  title: string | null;
  channel: string | null;
  youtube_url: string;
  video_id: string;
  transcript: string | null;
  notes: string | null;
  storage_path: string | null;
  source_url?: string | null;
  category?: string | null;
};

export type StudyTag = {
  id: string;
  slug: string;
  label: string;
};

export type QuizAttempt = {
  picked: number | null;
  revealed: boolean;
  correct: boolean | null;
};