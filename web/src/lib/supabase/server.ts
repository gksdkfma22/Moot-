import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseEnv } from "./env";

/** 요청마다 새 클라이언트를 만든다. 서버 컴포넌트에서는 쿠키를 쓸 수 없어 갱신은 proxy.ts 가 맡는다. */
export async function createClient() {
  const cookieStore = await cookies();
  const { url, key } = supabaseEnv();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // 서버 컴포넌트에서 호출된 경우: proxy.ts 가 세션을 갱신한다
        }
      },
    },
  });
}
