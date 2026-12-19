import config from '../config';

type SendResult = { delivered: boolean } & Record<string, unknown>;

/**
 * Sends an email using the Plunk API (https://next-api.useplunk.com; the old
 * api.useplunk.com v1 host has been shut down and answers 410).
 * Plunk requires a `from` address on a verified domain, set with PLUNK_FROM_EMAIL.
 * @param to recipient email address
 * @param subject email subject
 * @param body email body (HTML)
 */
export const sendEmail = async (to: string, subject: string, body: string): Promise<SendResult | undefined> => {
    if (!config.plunk_secret_key || !config.plunk_from_email) {
        console.error('Plunk Email Error: PLUNK_SECRET_KEY and PLUNK_FROM_EMAIL must both be set');
        return { delivered: false };
    }

    try {
        const response = await fetch(`${config.plunk_api_url}/v1/send`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${config.plunk_secret_key}`,
            },
            body: JSON.stringify({
                to,
                from: { name: config.plunk_from_name, email: config.plunk_from_email },
                subject,
                body,
            }),
        });

        const result = (await response.json().catch(() => ({}))) as Record<string, unknown>;

        if (!response.ok) {
            // We don't throw here to avoid breaking the main flow (e.g. order placement)
            // but we log it for debugging.
            console.error('Plunk Email Error:', response.status, result);
        }

        return { ...result, delivered: response.ok };
    } catch (error) {
        console.error('Plunk Email Request Failed:', error);
    }
};
