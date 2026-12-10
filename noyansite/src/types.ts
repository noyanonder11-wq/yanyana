export interface Question { text: string; kind: 'scale' | 'choice' | 'text'; options: string[]; }
export interface Profile {
  nick: string; role: string; approved: boolean; rejected: boolean; city: string; bio: string; interests: string; searchable: boolean;
  age: string; diagnosis: string; education: string; name: string; consentPosts: boolean; consentSurvey: boolean; consentContact: boolean;
}
export interface Account { id: string; nick: string; role: string; city: string; bio: string; interests: string; }
export interface Post { id: string; authorId: string; author: string; title: string; body: string; category: string; ts: number; likes: number; comments: number; liked: boolean; canDelete: boolean; }
export interface Comment { id: string; postId: string; author: string; text: string; ts: number; canDelete: boolean; }
export interface Survey { id: string; title: string; description: string; questions: Question[]; official: boolean; author: string; ts: number; responses: number; answered: boolean; canDelete: boolean; }
export interface Study { id: string; title: string; university: string; summary: string; unit: string; labels: string[]; values: number[]; }
export interface AppState {
  me: { id: string; username: string; admin: boolean; official: boolean };
  profile: Profile | null;
  accounts: Account[]; posts: Post[]; comments: Comment[]; surveys: Survey[]; studies: Study[];
  members: number; contributions: number;
  pending: { id: string; nick: string; role: string }[];
}
export interface SurveyResults { answers: string[][]; }
