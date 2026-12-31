export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      achievements: {
        Row: {
          code: string;
          created_at: string;
          description: string | null;
          id: string;
          is_global: boolean;
          metric: string | null;
          name: string;
          rarity: string;
          threshold: number | null;
          title: string | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          is_global?: boolean;
          metric?: string | null;
          name: string;
          rarity?: string;
          threshold?: number | null;
          title?: string | null;
          user_id?: string | null;
        };
        Update: {
          code?: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          is_global?: boolean;
          metric?: string | null;
          name?: string;
          rarity?: string;
          threshold?: number | null;
          title?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "achievements_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      ai_recommendations: {
        Row: {
          created_at: string;
          id: string;
          payload: NonNullable<Json>;
          reason: string | null;
          rec_type: string;
          snoozed_until: string | null;
          status: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          payload: NonNullable<Json>;
          reason?: string | null;
          rec_type: string;
          snoozed_until?: string | null;
          status?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          payload?: NonNullable<Json>;
          reason?: string | null;
          rec_type?: string;
          snoozed_until?: string | null;
          status?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ai_recommendations_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      chat_messages: {
        Row: {
          created_at: string;
          id: string;
          parts: NonNullable<Json>;
          role: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          parts: NonNullable<Json>;
          role: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          parts?: NonNullable<Json>;
          role?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_messages_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      discoveries: {
        Row: {
          description: string | null;
          discovered_at: string;
          id: string;
          name: string;
          rarity: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          description?: string | null;
          discovered_at?: string;
          id?: string;
          name: string;
          rarity?: string;
          user_id?: string;
        };
        Update: {
          description?: string | null;
          discovered_at?: string;
          id?: string;
          name?: string;
          rarity?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "discoveries_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      exercises: {
        Row: {
          created_at: string;
          description: string | null;
          equipment: string | null;
          id: string;
          is_global: boolean;
          muscle_group: string;
          movement_pattern: string | null;
          name: string;
          instructions: string | null;
          secondary_muscles: string[];
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string | null;
          equipment?: string | null;
          id?: string;
          is_global?: boolean;
          muscle_group: string;
          movement_pattern?: string | null;
          name: string;
          instructions?: string | null;
          secondary_muscles?: string[];
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          equipment?: string | null;
          id?: string;
          is_global?: boolean;
          muscle_group?: string;
          movement_pattern?: string | null;
          name?: string;
          instructions?: string | null;
          secondary_muscles?: string[];
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "exercises_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      goals: {
        Row: {
          achieved_at: string | null;
          active: boolean;
          category: string;
          created_at: string;
          id: string;
          label: string;
          priority: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          achieved_at?: string | null;
          active?: boolean;
          category?: string;
          created_at?: string;
          id?: string;
          label: string;
          priority?: number;
          user_id?: string;
        };
        Update: {
          achieved_at?: string | null;
          active?: boolean;
          category?: string;
          created_at?: string;
          id?: string;
          label?: string;
          priority?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goals_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      game_master_rate_limits: {
        Row: {
          endpoint: string;
          request_count: number;
          user_id: string;
          window_started_at: string;
        };
        Insert: {
          endpoint: string;
          request_count?: number;
          user_id: string;
          window_started_at: string;
        };
        Update: {
          endpoint?: string;
          request_count?: number;
          user_id?: string;
          window_started_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_master_rate_limits_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      journal_entries: {
        Row: {
          content: string;
          created_at: string;
          entry_date: string;
          id: string;
          mood: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          content: string;
          created_at?: string;
          entry_date?: string;
          id?: string;
          mood?: string | null;
          user_id?: string;
        };
        Update: {
          content?: string;
          created_at?: string;
          entry_date?: string;
          id?: string;
          mood?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "journal_entries_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      learning_sessions: {
        Row: {
          created_at: string;
          id: string;
          kind: string;
          minutes: number;
          pages: number | null;
          session_date: string;
          skill_id: string | null;
          takeaway: string | null;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          kind: string;
          minutes: number;
          pages?: number | null;
          session_date: string;
          skill_id?: string | null;
          takeaway?: string | null;
          title: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          kind?: string;
          minutes?: number;
          pages?: number | null;
          session_date?: string;
          skill_id?: string | null;
          takeaway?: string | null;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "learning_sessions_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "skills";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "learning_sessions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      mission_evaluations: {
        Row: {
          correct: NonNullable<Json>;
          created_at: string;
          criteria: NonNullable<Json>;
          evidence_id: string;
          id: string;
          improvements: NonNullable<Json>;
          incorrect: NonNullable<Json>;
          model: string | null;
          passed: boolean;
          quest_id: string;
          score: number;
          summary: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          correct?: NonNullable<Json>;
          created_at?: string;
          criteria?: NonNullable<Json>;
          evidence_id: string;
          id?: string;
          improvements?: NonNullable<Json>;
          incorrect?: NonNullable<Json>;
          model?: string | null;
          passed: boolean;
          quest_id: string;
          score: number;
          summary: string;
          user_id: string;
        };
        Update: {
          correct?: NonNullable<Json>;
          created_at?: string;
          criteria?: NonNullable<Json>;
          evidence_id?: string;
          id?: string;
          improvements?: NonNullable<Json>;
          incorrect?: NonNullable<Json>;
          model?: string | null;
          passed?: boolean;
          quest_id?: string;
          score?: number;
          summary?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "mission_evaluations_evidence_id_fkey";
            columns: ["evidence_id"];
            isOneToOne: true;
            referencedRelation: "mission_evidence";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "mission_evaluations_quest_id_fkey";
            columns: ["quest_id"];
            isOneToOne: false;
            referencedRelation: "quests";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "mission_evaluations_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      mission_evidence: {
        Row: {
          attempt: number;
          content: string;
          created_at: string;
          evaluated_at: string | null;
          id: string;
          period_key: string;
          quest_id: string;
          status: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempt?: number;
          content: string;
          created_at?: string;
          evaluated_at?: string | null;
          id?: string;
          period_key: string;
          quest_id: string;
          status?: string;
          user_id: string;
        };
        Update: {
          attempt?: number;
          content?: string;
          created_at?: string;
          evaluated_at?: string | null;
          id?: string;
          period_key?: string;
          quest_id?: string;
          status?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "mission_evidence_quest_id_fkey";
            columns: ["quest_id"];
            isOneToOne: false;
            referencedRelation: "quests";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "mission_evidence_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      player_achievements: {
        Row: {
          achievement_id: string;
          id: string;
          unlocked_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          achievement_id: string;
          id?: string;
          unlocked_at?: string;
          user_id?: string;
        };
        Update: {
          achievement_id?: string;
          id?: string;
          unlocked_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "player_achievements_achievement_id_fkey";
            columns: ["achievement_id"];
            isOneToOne: false;
            referencedRelation: "achievements";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "player_achievements_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      player_attributes: {
        Row: {
          attribute_xp: NonNullable<Json>;
          creativity: number;
          discipline: number;
          id: string;
          intellect: number;
          last_activity_date: string | null;
          social: number;
          streak_days: number;
          strength: number;
          updated_at: string;
          user_id: string;
          vitality: number;
        };
        ComputedFields: never;
        Insert: {
          attribute_xp?: NonNullable<Json>;
          creativity?: number;
          discipline?: number;
          id?: string;
          intellect?: number;
          last_activity_date?: string | null;
          social?: number;
          streak_days?: number;
          strength?: number;
          updated_at?: string;
          user_id?: string;
          vitality?: number;
        };
        Update: {
          attribute_xp?: NonNullable<Json>;
          creativity?: number;
          discipline?: number;
          id?: string;
          intellect?: number;
          last_activity_date?: string | null;
          social?: number;
          streak_days?: number;
          strength?: number;
          updated_at?: string;
          user_id?: string;
          vitality?: number;
        };
        Relationships: [
          {
            foreignKeyName: "player_attributes_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      player_memories: {
        Row: {
          content: string;
          created_at: string;
          id: string;
          kind: string;
          source: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          content: string;
          created_at?: string;
          id?: string;
          kind?: string;
          source?: string;
          user_id?: string;
        };
        Update: {
          content?: string;
          created_at?: string;
          id?: string;
          kind?: string;
          source?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "player_memories_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      profiles: {
        Row: {
          availability_hours_week: number;
          bio: string | null;
          created_at: string;
          display_name: string;
          id: string;
          intensity_mode: string;
          memory_summary: Json | null;
          memory_updated_at: string | null;
          onboarded: boolean;
          priorities: NonNullable<Json>;
          timezone: string;
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          availability_hours_week?: number;
          bio?: string | null;
          created_at?: string;
          display_name?: string;
          id?: string;
          intensity_mode?: string;
          memory_summary?: Json | null;
          memory_updated_at?: string | null;
          onboarded?: boolean;
          priorities?: NonNullable<Json>;
          timezone?: string;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          availability_hours_week?: number;
          bio?: string | null;
          created_at?: string;
          display_name?: string;
          id?: string;
          intensity_mode?: string;
          memory_summary?: Json | null;
          memory_updated_at?: string | null;
          onboarded?: boolean;
          priorities?: NonNullable<Json>;
          timezone?: string;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      quest_completions: {
        Row: {
          completed_at: string;
          evidence: string | null;
          evidence_id: string | null;
          id: string;
          period_key: string;
          quest_id: string;
          score: number | null;
          user_id: string;
          verification: string;
          xp_granted: number;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string;
          evidence?: string | null;
          evidence_id?: string | null;
          id?: string;
          period_key: string;
          quest_id: string;
          score?: number | null;
          user_id?: string;
          verification?: string;
          xp_granted?: number;
        };
        Update: {
          completed_at?: string;
          evidence?: string | null;
          evidence_id?: string | null;
          id?: string;
          period_key?: string;
          quest_id?: string;
          score?: number | null;
          user_id?: string;
          verification?: string;
          xp_granted?: number;
        };
        Relationships: [
          {
            foreignKeyName: "quest_completions_evidence_id_fkey";
            columns: ["evidence_id"];
            isOneToOne: false;
            referencedRelation: "mission_evidence";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "quest_completions_quest_id_fkey";
            columns: ["quest_id"];
            isOneToOne: false;
            referencedRelation: "quests";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "quest_completions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      quests: {
        Row: {
          accepted_at: string | null;
          active: boolean;
          category: string;
          created_at: string;
          description: string | null;
          difficulty: string;
          duration_minutes: number;
          evidence_required: string | null;
          id: string;
          is_system: boolean;
          name: string;
          objectives: NonNullable<Json>;
          progress: NonNullable<Json>;
          quest_type: string;
          rationale: string | null;
          requirement: Json | null;
          skill_id: string | null;
          source: string;
          success_criteria: NonNullable<Json>;
          updated_at: string;
          user_id: string;
          verification_method: string;
          xp_reward: number;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          active?: boolean;
          category?: string;
          created_at?: string;
          description?: string | null;
          difficulty?: string;
          duration_minutes?: number;
          evidence_required?: string | null;
          id?: string;
          is_system?: boolean;
          name: string;
          objectives?: NonNullable<Json>;
          progress?: NonNullable<Json>;
          quest_type: string;
          rationale?: string | null;
          requirement?: Json | null;
          skill_id?: string | null;
          source?: string;
          success_criteria?: NonNullable<Json>;
          updated_at?: string;
          user_id?: string;
          verification_method?: string;
          xp_reward?: number;
        };
        Update: {
          accepted_at?: string | null;
          active?: boolean;
          category?: string;
          created_at?: string;
          description?: string | null;
          difficulty?: string;
          duration_minutes?: number;
          evidence_required?: string | null;
          id?: string;
          is_system?: boolean;
          name?: string;
          objectives?: NonNullable<Json>;
          progress?: NonNullable<Json>;
          quest_type?: string;
          rationale?: string | null;
          requirement?: Json | null;
          skill_id?: string | null;
          source?: string;
          success_criteria?: NonNullable<Json>;
          updated_at?: string;
          user_id?: string;
          verification_method?: string;
          xp_reward?: number;
        };
        Relationships: [
          {
            foreignKeyName: "quests_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "skills";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "quests_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      skill_assessments: {
        Row: {
          confidence: string;
          created_at: string;
          evidence: string | null;
          id: string;
          mastery: number;
          skill_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          confidence?: string;
          created_at?: string;
          evidence?: string | null;
          id?: string;
          mastery: number;
          skill_id: string;
          user_id?: string;
        };
        Update: {
          confidence?: string;
          created_at?: string;
          evidence?: string | null;
          id?: string;
          mastery?: number;
          skill_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "skill_assessments_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "skills";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "skill_assessments_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      skill_prerequisites: {
        Row: {
          id: string;
          prerequisite_id: string;
          skill_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          prerequisite_id: string;
          skill_id: string;
          user_id?: string;
        };
        Update: {
          id?: string;
          prerequisite_id?: string;
          skill_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "skill_prerequisites_prerequisite_id_fkey";
            columns: ["prerequisite_id"];
            isOneToOne: false;
            referencedRelation: "skills";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "skill_prerequisites_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "skills";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "skill_prerequisites_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      skills: {
        Row: {
          confidence: string;
          created_at: string;
          description: string | null;
          demonstrated_mastery: number;
          domain: string;
          effects: NonNullable<Json>;
          id: string;
          is_custom: boolean;
          last_practice_date: string | null;
          max_level: number;
          mastery: number;
          name: string;
          next_action: string | null;
          origin: string;
          position_x: number;
          position_y: number;
          prerequisite_mastery: number;
          specialization: string | null;
          skill_level: number;
          unlock_attribute: string | null;
          unlock_attribute_value: number;
          unlock_level: number;
          unlock_xp: number;
          unlocked_at: string | null;
          upgrade_xp_cost: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          confidence?: string;
          created_at?: string;
          description?: string | null;
          demonstrated_mastery?: number;
          domain: string;
          effects?: NonNullable<Json>;
          id?: string;
          is_custom?: boolean;
          last_practice_date?: string | null;
          max_level?: number;
          mastery?: number;
          name: string;
          next_action?: string | null;
          origin?: string;
          position_x?: number;
          position_y?: number;
          prerequisite_mastery?: number;
          specialization?: string | null;
          skill_level?: number;
          unlock_attribute?: string | null;
          unlock_attribute_value?: number;
          unlock_level?: number;
          unlock_xp?: number;
          unlocked_at?: string | null;
          upgrade_xp_cost?: number;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          confidence?: string;
          created_at?: string;
          description?: string | null;
          demonstrated_mastery?: number;
          domain?: string;
          effects?: NonNullable<Json>;
          id?: string;
          is_custom?: boolean;
          last_practice_date?: string | null;
          max_level?: number;
          mastery?: number;
          name?: string;
          next_action?: string | null;
          origin?: string;
          position_x?: number;
          position_y?: number;
          prerequisite_mastery?: number;
          specialization?: string | null;
          skill_level?: number;
          unlock_attribute?: string | null;
          unlock_attribute_value?: number;
          unlock_level?: number;
          unlock_xp?: number;
          unlocked_at?: string | null;
          upgrade_xp_cost?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "skills_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      skill_upgrade_purchases: {
        Row: {
          created_at: string;
          effect: NonNullable<Json>;
          id: string;
          skill_id: string;
          skill_level: number;
          user_id: string;
          xp_cost: number;
        };
        Insert: {
          created_at?: string;
          effect?: NonNullable<Json>;
          id?: string;
          skill_id: string;
          skill_level: number;
          user_id?: string;
          xp_cost: number;
        };
        Update: {
          created_at?: string;
          effect?: NonNullable<Json>;
          id?: string;
          skill_id?: string;
          skill_level?: number;
          user_id?: string;
          xp_cost?: number;
        };
        Relationships: [
          {
            foreignKeyName: "skill_upgrade_purchases_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "skills";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "skill_upgrade_purchases_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      body_measurements: {
        Row: {
          chest_cm: number | null;
          created_at: string;
          hip_cm: number | null;
          id: string;
          left_arm_cm: number | null;
          left_thigh_cm: number | null;
          measured_at: string;
          neck_cm: number | null;
          notes: string | null;
          right_arm_cm: number | null;
          right_thigh_cm: number | null;
          user_id: string;
          waist_cm: number | null;
          weight_kg: number | null;
        };
        ComputedFields: never;
        Insert: {
          chest_cm?: number | null;
          created_at?: string;
          hip_cm?: number | null;
          id?: string;
          left_arm_cm?: number | null;
          left_thigh_cm?: number | null;
          measured_at?: string;
          neck_cm?: number | null;
          notes?: string | null;
          right_arm_cm?: number | null;
          right_thigh_cm?: number | null;
          user_id?: string;
          waist_cm?: number | null;
          weight_kg?: number | null;
        };
        Update: {
          chest_cm?: number | null;
          created_at?: string;
          hip_cm?: number | null;
          id?: string;
          left_arm_cm?: number | null;
          left_thigh_cm?: number | null;
          measured_at?: string;
          neck_cm?: number | null;
          notes?: string | null;
          right_arm_cm?: number | null;
          right_thigh_cm?: number | null;
          user_id?: string;
          waist_cm?: number | null;
          weight_kg?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "body_measurements_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      workout_routines: {
        Row: {
          created_at: string;
          description: string | null;
          id: string;
          name: string;
          scheduled_weekdays: number[];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string | null;
          id?: string;
          name: string;
          scheduled_weekdays?: number[];
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          id?: string;
          name?: string;
          scheduled_weekdays?: number[];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workout_routines_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      workout_routine_exercises: {
        Row: {
          created_at: string;
          exercise_id: string;
          id: string;
          is_warmup: boolean;
          notes: string | null;
          position: number;
          reps_max: number;
          reps_min: number;
          rest_seconds: number;
          routine_id: string;
          target_sets: number;
          target_weight: number | null;
          tempo_concentric_seconds: number;
          tempo_eccentric_seconds: number;
          tempo_pause_seconds: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          exercise_id: string;
          id?: string;
          is_warmup?: boolean;
          notes?: string | null;
          position: number;
          reps_max?: number;
          reps_min?: number;
          rest_seconds?: number;
          routine_id: string;
          target_sets?: number;
          target_weight?: number | null;
          tempo_concentric_seconds?: number;
          tempo_eccentric_seconds?: number;
          tempo_pause_seconds?: number;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          exercise_id?: string;
          id?: string;
          is_warmup?: boolean;
          notes?: string | null;
          position?: number;
          reps_max?: number;
          reps_min?: number;
          rest_seconds?: number;
          routine_id?: string;
          target_sets?: number;
          target_weight?: number | null;
          tempo_concentric_seconds?: number;
          tempo_eccentric_seconds?: number;
          tempo_pause_seconds?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workout_routine_exercises_exercise_id_fkey";
            columns: ["exercise_id"];
            isOneToOne: false;
            referencedRelation: "exercises";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workout_routine_exercises_routine_id_user_id_fkey";
            columns: ["routine_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "workout_routines";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      workout_sessions: {
        Row: {
          completed_at: string | null;
          created_at: string;
          id: string;
          name: string;
          notes: string | null;
          rest_ends_at: string | null;
          rest_remaining_seconds: number | null;
          rest_started_at: string | null;
          rest_state: string;
          revision: number;
          routine_id: string | null;
          started_at: string;
          status: string;
          updated_at: string;
          user_id: string;
          workout_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string | null;
          created_at?: string;
          id: string;
          name: string;
          notes?: string | null;
          rest_ends_at?: string | null;
          rest_remaining_seconds?: number | null;
          rest_started_at?: string | null;
          rest_state?: string;
          revision?: number;
          routine_id?: string | null;
          started_at?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
          workout_id?: string | null;
        };
        Update: {
          completed_at?: string | null;
          created_at?: string;
          id?: string;
          name?: string;
          notes?: string | null;
          rest_ends_at?: string | null;
          rest_remaining_seconds?: number | null;
          rest_started_at?: string | null;
          rest_state?: string;
          revision?: number;
          routine_id?: string | null;
          started_at?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
          workout_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "workout_sessions_routine_id_fkey";
            columns: ["routine_id"];
            isOneToOne: false;
            referencedRelation: "workout_routines";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workout_sessions_workout_id_fkey";
            columns: ["workout_id"];
            isOneToOne: true;
            referencedRelation: "workouts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workout_sessions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      workout_session_sets: {
        Row: {
          created_at: string;
          exercise_id: string;
          id: string;
          is_warmup: boolean;
          reps: number;
          rest_seconds: number | null;
          sequence: number;
          session_id: string;
          set_index: number;
          tempo: string | null;
          user_id: string;
          weight: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          exercise_id: string;
          id: string;
          is_warmup?: boolean;
          reps: number;
          rest_seconds?: number | null;
          session_id: string;
          set_index: number;
          tempo?: string | null;
          user_id?: string;
          weight: number;
        };
        Update: {
          created_at?: string;
          exercise_id?: string;
          id?: string;
          is_warmup?: boolean;
          reps?: number;
          rest_seconds?: number | null;
          session_id?: string;
          set_index?: number;
          tempo?: string | null;
          user_id?: string;
          weight?: number;
        };
        Relationships: [
          {
            foreignKeyName: "workout_session_sets_exercise_id_fkey";
            columns: ["exercise_id"];
            isOneToOne: false;
            referencedRelation: "exercises";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workout_session_sets_session_id_user_id_fkey";
            columns: ["session_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "workout_sessions";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      workout_sets: {
        Row: {
          created_at: string;
          exercise_id: string;
          id: string;
          reps: number;
          rest_seconds: number | null;
          set_index: number;
          tempo: string | null;
          user_id: string;
          weight: number;
          workout_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          exercise_id: string;
          id?: string;
          reps?: number;
          rest_seconds?: number | null;
          set_index: number;
          tempo?: string | null;
          user_id?: string;
          weight?: number;
          workout_id: string;
        };
        Update: {
          created_at?: string;
          exercise_id?: string;
          id?: string;
          reps?: number;
          rest_seconds?: number | null;
          set_index?: number;
          tempo?: string | null;
          user_id?: string;
          weight?: number;
          workout_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workout_sets_exercise_id_fkey";
            columns: ["exercise_id"];
            isOneToOne: false;
            referencedRelation: "exercises";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workout_sets_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "workout_sets_workout_id_fkey";
            columns: ["workout_id"];
            isOneToOne: false;
            referencedRelation: "workouts";
            referencedColumns: ["id"];
          },
        ];
      };
      workouts: {
        Row: {
          created_at: string;
          duration_minutes: number | null;
          id: string;
          name: string;
          notes: string | null;
          total_volume: number;
          user_id: string;
          workout_date: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          duration_minutes?: number | null;
          id?: string;
          name: string;
          notes?: string | null;
          total_volume?: number;
          user_id?: string;
          workout_date?: string;
        };
        Update: {
          created_at?: string;
          duration_minutes?: number | null;
          id?: string;
          name?: string;
          notes?: string | null;
          total_volume?: number;
          user_id?: string;
          workout_date?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workouts_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      xp_transactions: {
        Row: {
          amount: number;
          created_at: string;
          description: string | null;
          id: string;
          source: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          description?: string | null;
          id?: string;
          source: string;
          user_id?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          description?: string | null;
          id?: string;
          source?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "xp_transactions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_ai_skill_recommendation: { Args: { p_id: string }; Returns: Json };
      accept_quest: { Args: { p_quest_id: string }; Returns: Json };
      add_attribute: {
        Args: { p_amount: number; p_attribute: string; p_user: string };
        Returns: undefined;
      };
      award_xp: {
        Args: { p_amount: number; p_description?: string; p_source: string };
        Returns: number;
      };
      begin_progress: {
        Args: Record<PropertyKey, never>;
        Returns: Record<string, unknown>;
      };
      category_attribute: { Args: { p_category: string }; Returns: string };
      claim_achievement: { Args: { p_code: string }; Returns: Json };
      complete_quest: {
        Args: { p_evidence?: string; p_quest_id: string };
        Returns: Json;
      };
      consume_game_master_rate_limit: { Args: { p_endpoint: string }; Returns: Json };
      finish_workout_session: {
        Args: {
          p_expected_revision: number;
          p_notes?: string;
          p_operation_id: string;
          p_session_id: string;
        };
        Returns: Json;
      };
      finish_quest: {
        Args: {
          p_evidence: string;
          p_evidence_id: string;
          p_period: string;
          p_quest: Omit<
            Database["public"]["Tables"]["quests"]["Row"],
            Database["public"]["Tables"]["quests"]["ComputedFields"]
          >;
          p_score: number;
          p_verification: string;
        };
        Returns: undefined;
      };
      grant_xp: {
        Args: {
          p_amount: number;
          p_attribute: string;
          p_description: string;
          p_source: string;
          p_user: string;
        };
        Returns: undefined;
      };
      log_learning: {
        Args: {
          p_kind: string;
          p_minutes: number;
          p_pages: number;
          p_skill_id: string;
          p_takeaway: string;
          p_title: string;
        };
        Returns: Json;
      };
      log_skill_assessment: {
        Args: {
          p_confidence: string;
          p_evidence?: string;
          p_mastery: number;
          p_skill_id: string;
        };
        Returns: Json;
      };
      log_workout: {
        Args: {
          p_date: string;
          p_duration: number;
          p_name: string;
          p_notes: string;
          p_sets: Json;
        };
        Returns: Json;
      };
      record_workout_session_set: {
        Args: {
          p_expected_revision: number;
          p_exercise_id: string;
          p_is_warmup?: boolean;
          p_operation_id: string;
          p_reps: number;
          p_rest_seconds?: number | null;
          p_session_id: string;
          p_set_id: string;
          p_set_index: number;
          p_tempo?: string | null;
          p_weight: number;
        };
        Returns: Json;
      };
      start_workout_session: {
        Args: {
          p_name: string;
          p_operation_id: string;
          p_routine_id?: string;
          p_session_id: string;
        };
        Returns: Json;
      };
      update_workout_rest: {
        Args: {
          p_action: string;
          p_expected_revision: number;
          p_operation_id: string;
          p_seconds?: number;
          p_session_id: string;
        };
        Returns: Json;
      };
      player_intensity: { Args: { p_user: string }; Returns: Json };
      player_metric: {
        Args: { p_metric: string; p_user: string };
        Returns: number;
      };
      player_state: { Args: Record<PropertyKey, never>; Returns: Json };
      player_today: { Args: { p_user: string }; Returns: string };
      player_total_xp: { Args: { p_user_id: string }; Returns: number };
      player_tz: { Args: { p_user: string }; Returns: string };
      progress_result: {
        Args: { p_before: number; p_extra: Json; p_user: string };
        Returns: Json;
      };
      provision_player: { Args: { p_user: string }; Returns: undefined };
      quest_period: {
        Args: { p_today: string; p_type: string };
        Returns: string;
      };
      quest_reward: {
        Args: { p_difficulty: string; p_type: string };
        Returns: number;
      };
      record_mission_evaluation: {
        Args: {
          p_correct: Json;
          p_criteria: Json;
          p_evidence_id: string;
          p_evidence_content: string;
          p_improvements: Json;
          p_incorrect: Json;
          p_model: string;
          p_passed: boolean;
          p_score: number;
          p_summary: string;
          p_user: string;
        };
        Returns: Json;
      };
      resolve_recommendation: {
        Args: { p_action: string; p_days?: number; p_id: string };
        Returns: Json;
      };
      set_quest_objective: {
        Args: { p_done: boolean; p_index: number; p_quest_id: string };
        Returns: Json;
      };
      setup_starter_content: { Args: { p_user: string }; Returns: undefined };
      submit_mission_evidence: {
        Args: { p_content: string; p_quest_id: string };
        Returns: Json;
      };
      sync_achievements: { Args: Record<PropertyKey, never>; Returns: Json };
      sync_skill_unlocks: { Args: Record<PropertyKey, never>; Returns: Json };
      unlock_achievements: { Args: { p_user: string }; Returns: Json };
      upgrade_skill: { Args: { p_skill_id: string }; Returns: Json };
      xp_from_source_today: {
        Args: { p_source: string; p_user: string };
        Returns: {
          entries: number;
          total: number;
        }[];
      };
      xp_level: { Args: { p_xp: number }; Returns: number };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
