export const tables = {
  users: { tab: 'Kullanıcılar', columns: ['id', 'username', 'username_key', 'password_hash', 'recovery_hash', 'session_version', 'admin', 'created_at'] },
  profiles: { tab: 'Profiller', columns: ['id', 'nick', 'nick_key', 'role', 'approval', 'city', 'bio', 'interests', 'searchable', 'created_at'] },
  research: { tab: 'Araştırma İzinleri', columns: ['id', 'consent_posts', 'consent_survey', 'consent_contact', 'nick', 'name', 'age', 'diagnosis', 'education', 'city', 'updated_at'] },
  posts: { tab: 'Gönderiler', columns: ['id', 'uid', 'title', 'body', 'category', 'research_consent', 'created_at'] },
  comments: { tab: 'Yorumlar', columns: ['id', 'post_id', 'uid', 'text', 'research_consent', 'created_at'] },
  likes: { tab: 'Beğeniler', columns: ['id', 'post_id', 'uid'] },
  surveys: { tab: 'Anketler', columns: ['id', 'uid', 'title', 'description', 'questions', 'official', 'created_at'] },
  responses: { tab: 'Anket Yanıtları', columns: ['id', 'survey_id', 'answers', 'created_on'] },
  studies: { tab: 'Araştırmalar', columns: ['id', 'title', 'university', 'summary', 'unit', 'labels', 'values', 'created_at'] },
};
export type TableName = keyof typeof tables;
export type Row = Record<string, string>;
export type Db = Record<TableName, Row[]>;
export type Op =
  | { op: 'read'; table: TableName }
  | { op: 'insert' | 'upsert'; table: TableName; row: Row; unique?: string }
  | { op: 'update'; table: TableName; where: Row; set: Row }
  | { op: 'delete'; table: TableName; where: Row };
