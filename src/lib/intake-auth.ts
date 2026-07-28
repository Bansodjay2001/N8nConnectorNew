function getConfiguredIntakeSecrets() {
  return [process.env.N8N_INTAKE_SECRET, process.env.N8N_INTAKE_SECRET1]
    .map((secret) => secret?.trim())
    .filter((secret): secret is string => Boolean(secret));
}

export function isValidIntakeRequest(request: Request) {
  const apiKey = request.headers.get("x-api-key")?.trim();
  if (!apiKey) return false;

  return getConfiguredIntakeSecrets().includes(apiKey);
}

export function hasConfiguredIntakeSecret() {
  return getConfiguredIntakeSecrets().length > 0;
}