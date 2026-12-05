import { apiFetch } from '../api/apiFetch';

/** One published announcement in `GET /announcements` (newest first, audience already filtered). */
export interface Announcement {
  id: string;
  title: string;
  /** Plain text; line breaks are kept. */
  body: string;
  /** In-app path (e.g. "/match") or null. */
  url: string | null;
  publishedAt: string;
}

export interface AnnouncementsResponse {
  items: Announcement[];
  pagination: { page: number; pageSize: number; total: number };
}

export function getAnnouncements(page = 1, pageSize = 10): Promise<AnnouncementsResponse> {
  return apiFetch<AnnouncementsResponse>(`/announcements?page=${page}&pageSize=${pageSize}`);
}
