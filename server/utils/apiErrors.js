export function getClientErrorResponse(error, fallbackMessage) {
  const status = error?.status || 500;
  const code = error?.code || error?.error?.code || 'server_error';

  if (status === 429 && code === 'insufficient_quota') {
    return {
      status,
      body: {
        code,
        error: 'OpenAI quota is exhausted. Please check the API key billing and quota.'
      }
    };
  }

  return {
    status,
    body: {
      code,
      error: error?.message || fallbackMessage
    }
  };
}
