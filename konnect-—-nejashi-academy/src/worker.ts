import { onRequest } from '../functions/api/[[route]]';

interface WorkerEnv {
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
  KONNECT_DB?: Parameters<typeof onRequest>[0]['env']['KONNECT_DB'];
  KONNECT_VIDEOS?: Parameters<typeof onRequest>[0]['env']['KONNECT_VIDEOS'];
  SESSION_SECRET?: string;
  TEACHER_SIGNUP_CODE?: string;
  ADMIN_SIGNUP_CODE?: string;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      return onRequest({ request, env });
    }
    return env.ASSETS.fetch(request);
  },
};
