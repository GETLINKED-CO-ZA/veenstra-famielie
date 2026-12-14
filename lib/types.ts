export type Person = {
  id: string; full_name: string; birth_date: string | null; country: string | null; city: string | null;
  bio: string | null; photo_url: string | null; mother_id: string | null; father_id: string | null;
  spouse_name: string | null; relationship_note: string | null; history_answers: string[] | null;
  achievements: string | null; goals: string | null; created_at?: string;
};
export type EventItem = { id: string; title: string; event_date: string; event_type: string; person_id?: string | null };
