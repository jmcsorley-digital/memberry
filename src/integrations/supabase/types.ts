export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      affirmations: {
        Row: {
          category: string
          created_at: string
          id: string
          is_favorite: boolean
          source: string
          text: string
          user_id: string
          video_id: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          id?: string
          is_favorite?: boolean
          source?: string
          text: string
          user_id: string
          video_id?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          is_favorite?: boolean
          source?: string
          text?: string
          user_id?: string
          video_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "affirmations_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage: {
        Row: {
          created_at: string
          endpoint: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          endpoint: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          endpoint?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      cards: {
        Row: {
          created_at: string
          difficulty: number | null
          due_at: string | null
          ease_factor: number
          flashcard_id: string | null
          fsrs_state: number
          id: string
          interval: number
          lapses: number
          last_review: string | null
          next_review_date: string
          question_id: string | null
          reps: number
          stability: number | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          difficulty?: number | null
          due_at?: string | null
          ease_factor?: number
          flashcard_id?: string | null
          fsrs_state?: number
          id?: string
          interval?: number
          lapses?: number
          last_review?: string | null
          next_review_date?: string
          question_id?: string | null
          reps?: number
          stability?: number | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          difficulty?: number | null
          due_at?: string | null
          ease_factor?: number
          flashcard_id?: string | null
          fsrs_state?: number
          id?: string
          interval?: number
          lapses?: number
          last_review?: string | null
          next_review_date?: string
          question_id?: string | null
          reps?: number
          stability?: number | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cards_flashcard_id_fkey"
            columns: ["flashcard_id"]
            isOneToOne: false
            referencedRelation: "flashcards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cards_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          id: string
          label: string
          slug: string
          sort_order: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label: string
          slug: string
          sort_order?: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          slug?: string
          sort_order?: number
          user_id?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          created_at: string
          id: string
          parts: NonNullable<Json>
          role: string
          thread_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          parts?: NonNullable<Json>
          role: string
          thread_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          parts?: NonNullable<Json>
          role?: string
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "chat_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_threads: {
        Row: {
          created_at: string
          id: string
          scope: string
          title: string
          updated_at: string
          user_id: string
          video_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          scope: string
          title?: string
          updated_at?: string
          user_id: string
          video_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          scope?: string
          title?: string
          updated_at?: string
          user_id?: string
          video_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_threads_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          created_at: string
          id: string
          message: string
          page_path: string
          user_email: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          page_path: string
          user_email?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          page_path?: string
          user_email?: string | null
          user_id?: string
        }
        Relationships: []
      }
      flashcard_decks: {
        Row: {
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
          video_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id: string
          video_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
          video_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "flashcard_decks_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      flashcards: {
        Row: {
          back: string
          created_at: string
          deck_id: string
          front: string
          id: string
          sort_order: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          back: string
          created_at?: string
          deck_id: string
          front: string
          id?: string
          sort_order?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          back?: string
          created_at?: string
          deck_id?: string
          front?: string
          id?: string
          sort_order?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "flashcards_deck_id_fkey"
            columns: ["deck_id"]
            isOneToOne: false
            referencedRelation: "flashcard_decks"
            referencedColumns: ["id"]
          },
        ]
      }
      map_domain_tags: {
        Row: {
          created_at: string
          domain_id: string
          tag_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          domain_id: string
          tag_id: string
        }
        Update: {
          created_at?: string
          domain_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "map_domain_tags_domain_id_fkey"
            columns: ["domain_id"]
            isOneToOne: false
            referencedRelation: "map_domains"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_domain_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
        ]
      }
      map_domains: {
        Row: {
          color_key: number
          created_at: string
          id: string
          label: string
          slug: string
          sort_order: number
          summary: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color_key?: number
          created_at?: string
          id?: string
          label: string
          slug: string
          sort_order?: number
          summary?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          color_key?: number
          created_at?: string
          id?: string
          label?: string
          slug?: string
          sort_order?: number
          summary?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      map_skill_links: {
        Row: {
          created_at: string
          id: string
          question_id: string | null
          skill_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          question_id?: string | null
          skill_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          id?: string
          question_id?: string | null
          skill_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "map_skill_links_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_skill_links_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "map_skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_skill_links_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      map_skills: {
        Row: {
          created_at: string
          domain_id: string
          id: string
          label: string
          slug: string
          sort_order: number
          summary: string | null
          tag_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          domain_id: string
          id?: string
          label: string
          slug: string
          sort_order?: number
          summary?: string | null
          tag_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          domain_id?: string
          id?: string
          label?: string
          slug?: string
          sort_order?: number
          summary?: string | null
          tag_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "map_skills_domain_id_fkey"
            columns: ["domain_id"]
            isOneToOne: false
            referencedRelation: "map_domains"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_skills_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
        ]
      }
      motivation_clips: {
        Row: {
          created_at: string
          creator: string | null
          id: string
          is_favorite: boolean
          platform: string
          tags: string[]
          takeaway: string | null
          title: string | null
          url: string
          user_id: string
          video_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator?: string | null
          id?: string
          is_favorite?: boolean
          platform?: string
          tags?: string[]
          takeaway?: string | null
          title?: string | null
          url?: string
          user_id: string
          video_id?: string | null
        }
        Update: {
          created_at?: string
          creator?: string | null
          id?: string
          is_favorite?: boolean
          platform?: string
          tags?: string[]
          takeaway?: string | null
          title?: string | null
          url?: string
          user_id?: string
          video_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "motivation_clips_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          current_streak: number
          daily_goal: number
          eligibility_confirmed_at: string | null
          first_name: string | null
          last_name: string | null
          last_nudge_at: string | null
          last_reminder_on: string | null
          last_reviewed_on: string | null
          longest_streak: number
          new_cards_per_day: number
          onboarded_at: string | null
          privacy_version: string | null
          reminder_enabled: boolean
          reminder_hour: number
          review_cadence_days: number
          session_day: string | null
          session_done_on: string | null
          session_progress: number
          streak_last_day: string | null
          target_retention: number
          terms_accepted_at: string | null
          terms_version: string | null
          theme_preference: string
          timezone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_streak?: number
          daily_goal?: number
          eligibility_confirmed_at?: string | null
          first_name?: string | null
          last_name?: string | null
          last_nudge_at?: string | null
          last_reminder_on?: string | null
          last_reviewed_on?: string | null
          longest_streak?: number
          new_cards_per_day?: number
          onboarded_at?: string | null
          privacy_version?: string | null
          reminder_enabled?: boolean
          reminder_hour?: number
          review_cadence_days?: number
          session_day?: string | null
          session_done_on?: string | null
          session_progress?: number
          streak_last_day?: string | null
          target_retention?: number
          terms_accepted_at?: string | null
          terms_version?: string | null
          theme_preference?: string
          timezone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_streak?: number
          daily_goal?: number
          eligibility_confirmed_at?: string | null
          first_name?: string | null
          last_name?: string | null
          last_nudge_at?: string | null
          last_reminder_on?: string | null
          last_reviewed_on?: string | null
          longest_streak?: number
          new_cards_per_day?: number
          onboarded_at?: string | null
          privacy_version?: string | null
          reminder_enabled?: boolean
          reminder_hour?: number
          review_cadence_days?: number
          session_day?: string | null
          session_done_on?: string | null
          session_progress?: number
          streak_last_day?: string | null
          target_retention?: number
          terms_accepted_at?: string | null
          terms_version?: string | null
          theme_preference?: string
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      questions: {
        Row: {
          answer: string
          choices: Json | null
          correct_index: number | null
          created_at: string
          distractor_kind: string | null
          id: string
          question_text: string
          talking_point: string | null
          video_id: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          choices?: Json | null
          correct_index?: number | null
          created_at?: string
          distractor_kind?: string | null
          id?: string
          question_text: string
          talking_point?: string | null
          video_id: string
        }
        Update: {
          answer?: string
          choices?: Json | null
          correct_index?: number | null
          created_at?: string
          distractor_kind?: string | null
          id?: string
          question_text?: string
          talking_point?: string | null
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "questions_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      review_exclusions: {
        Row: {
          created_at: string
          flashcard_id: string | null
          id: string
          question_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          flashcard_id?: string | null
          id?: string
          question_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          flashcard_id?: string | null
          id?: string
          question_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_exclusions_flashcard_id_fkey"
            columns: ["flashcard_id"]
            isOneToOne: false
            referencedRelation: "flashcards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_exclusions_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          card_id: string
          id: string
          rating: number | null
          result: string
          reviewed_at: string
          scheduled_days: number | null
        }
        ComputedFields: never
        Insert: {
          card_id: string
          id?: string
          rating?: number | null
          result: string
          reviewed_at?: string
          scheduled_days?: number | null
        }
        Update: {
          card_id?: string
          id?: string
          rating?: number | null
          result?: string
          reviewed_at?: string
          scheduled_days?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
        ]
      }
      tags: {
        Row: {
          category_id: string | null
          created_at: string
          id: string
          label: string
          slug: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          created_at?: string
          id?: string
          label: string
          slug: string
          user_id: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          id?: string
          label?: string
          slug?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tags_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      teach_attempts: {
        Row: {
          answer: string
          created_at: string
          feedback: Json | null
          id: string
          section_id: string
          status: string
          updated_at: string
          used_hint: boolean
          used_source: boolean
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          answer?: string
          created_at?: string
          feedback?: Json | null
          id?: string
          section_id: string
          status?: string
          updated_at?: string
          used_hint?: boolean
          used_source?: boolean
          user_id: string
          video_id: string
        }
        Update: {
          answer?: string
          created_at?: string
          feedback?: Json | null
          id?: string
          section_id?: string
          status?: string
          updated_at?: string
          used_hint?: boolean
          used_source?: boolean
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teach_attempts_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "teach_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teach_attempts_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      teach_sections: {
        Row: {
          content_version: string
          created_at: string
          hint: string
          id: string
          passages: NonNullable<Json>
          position: number
          prompt: string
          title: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          content_version: string
          created_at?: string
          hint?: string
          id?: string
          passages?: NonNullable<Json>
          position: number
          prompt: string
          title: string
          user_id: string
          video_id: string
        }
        Update: {
          content_version?: string
          created_at?: string
          hint?: string
          id?: string
          passages?: NonNullable<Json>
          position?: number
          prompt?: string
          title?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teach_sections_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_chunks: {
        Row: {
          chunk_index: number
          content: string
          created_at: string
          embedding: string
          id: string
          transcript_length: number
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          chunk_index: number
          content: string
          created_at?: string
          embedding: string
          id?: string
          transcript_length?: number
          user_id: string
          video_id: string
        }
        Update: {
          chunk_index?: number
          content?: string
          created_at?: string
          embedding?: string
          id?: string
          transcript_length?: number
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_chunks_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_tags: {
        Row: {
          created_at: string
          source: string
          tag_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          source?: string
          tag_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          source?: string
          tag_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_tags_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      videos: {
        Row: {
          category: string | null
          category_source: string
          channel: string | null
          classification_error: string | null
          classified_at: string | null
          created_at: string
          id: string
          kind: string
          notes: string | null
          page_count: number | null
          source_url: string | null
          storage_path: string | null
          summary: string | null
          summary_generated_at: string | null
          title: string | null
          transcript: string | null
          user_id: string
          video_id: string
          youtube_url: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          category_source?: string
          channel?: string | null
          classification_error?: string | null
          classified_at?: string | null
          created_at?: string
          id?: string
          kind?: string
          notes?: string | null
          page_count?: number | null
          source_url?: string | null
          storage_path?: string | null
          summary?: string | null
          summary_generated_at?: string | null
          title?: string | null
          transcript?: string | null
          user_id: string
          video_id: string
          youtube_url: string
        }
        Update: {
          category?: string | null
          category_source?: string
          channel?: string | null
          classification_error?: string | null
          classified_at?: string | null
          created_at?: string
          id?: string
          kind?: string
          notes?: string | null
          page_count?: number | null
          source_url?: string | null
          storage_path?: string | null
          summary?: string | null
          summary_generated_at?: string | null
          title?: string | null
          transcript?: string | null
          user_id?: string
          video_id?: string
          youtube_url?: string
        }
        Relationships: []
      }
      workbook_responses: {
        Row: {
          created_at: string
          field_key: string
          id: string
          updated_at: string
          user_id: string
          value: string
          workbook_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          field_key: string
          id?: string
          updated_at?: string
          user_id: string
          value?: string
          workbook_id: string
        }
        Update: {
          created_at?: string
          field_key?: string
          id?: string
          updated_at?: string
          user_id?: string
          value?: string
          workbook_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workbook_responses_workbook_id_fkey"
            columns: ["workbook_id"]
            isOneToOne: false
            referencedRelation: "workbooks"
            referencedColumns: ["id"]
          },
        ]
      }
      workbooks: {
        Row: {
          created_at: string
          fields: NonNullable<Json>
          id: string
          intro: string | null
          is_actionable: boolean
          title: string
          updated_at: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fields?: NonNullable<Json>
          id?: string
          intro?: string | null
          is_actionable?: boolean
          title?: string
          updated_at?: string
          user_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          fields?: NonNullable<Json>
          id?: string
          intro?: string | null
          is_actionable?: boolean
          title?: string
          updated_at?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workbooks_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      consume_ai_quota: {
        Args: {
          p_daily_limit?: number
          p_endpoint: string
          p_hourly_limit?: number
          p_user_id: string
        }
        Returns: Json
      }
      default_affirmations: {
        Args: Record<PropertyKey, never>
        Returns: {
          category: string
          text: string
        }[]
      }
      default_affirmations_more: {
        Args: Record<PropertyKey, never>
        Returns: {
          category: string
          text: string
        }[]
      }
      default_category_labels: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      default_motivation: {
        Args: Record<PropertyKey, never>
        Returns: {
          takeaway: string
          theme: string
        }[]
      }
      default_motivation_more: {
        Args: Record<PropertyKey, never>
        Returns: {
          takeaway: string
          theme: string
        }[]
      }
      match_video_chunks: {
        Args: {
          match_count?: number
          p_user_id: string
          p_video_id: string
          query_embedding: string
        }
        Returns: {
          chunk_index: number
          content: string
          id: string
          similarity: number
          video_id: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
