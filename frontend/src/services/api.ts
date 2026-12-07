export interface AskResponse {
  answer: string;
  language: 'en' | 'hi';
  found: boolean;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://127.0.0.1:8000';

/**
 * Send the finalized user speech text to the backend POST /ask endpoint.
 */
export async function askQuestion(
  text: string,
  language: 'en' | 'hi',
  sessionId: string
): Promise<AskResponse> {
  const response = await fetch(`${API_BASE_URL}/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text,
      language,
      session_id: sessionId,
    }),
  });

  if (!response.ok) {
    throw new Error(`Backend returned status ${response.status}`);
  }

  return (await response.json()) as AskResponse;
}
