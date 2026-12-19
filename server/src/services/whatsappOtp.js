const { normalizePhone } = require('../utils/security');

function buildWhatsAppShareUrl(phone, text) {
  const normalized = normalizePhone(phone, process.env.DEFAULT_COUNTRY_CODE || '91');
  if (!normalized) {
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

/**
 * Unified WhatsApp outbound sender for:
 *  - OTP verification codes
 *  - Order status / arrival date / dispatch transport updates
 *  - Digital bill & credit ledger updates
 *  - Owner announcements
 */
async function sendWhatsAppMessage({ phone, message, templateOtp }) {
  const provider = (process.env.WHATSAPP_PROVIDER || 'owner_relay').toLowerCase();
  const normalized = normalizePhone(phone, process.env.DEFAULT_COUNTRY_CODE || '91');
  const whatsappUrl = buildWhatsAppShareUrl(normalized, message);

  if (!normalized) {
    return {
      channel: 'owner_relay',
      status: 'no_phone',
      detail: 'No customer WhatsApp phone number available.',
      whatsappUrl,
    };
  }

  if (provider === 'meta_cloud') {
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
    const templateName = process.env.WHATSAPP_TEMPLATE_NAME;

    if (!phoneNumberId || !accessToken) {
      return {
        channel: 'owner_relay',
        status: 'fallback_missing_keys',
        detail: 'Meta WhatsApp keys missing in .env; ready for 1-click WhatsApp send.',
        whatsappUrl,
      };
    }

    const url = `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`;
    const payload =
      templateOtp && templateName
        ? {
            messaging_product: 'whatsapp',
            to: normalized,
            type: 'template',
            template: {
              name: templateName,
              language: { code: 'en' },
              components: [
                { type: 'body', parameters: [{ type: 'text', text: templateOtp }] },
                { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: templateOtp }] },
              ],
            },
          }
        : {
            messaging_product: 'whatsapp',
            to: normalized,
            type: 'text',
            text: { body: message },
          };

    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return {
          channel: 'meta_cloud',
          status: 'failed_fallback',
          detail: data?.error?.message || `HTTP ${resp.status}`,
          whatsappUrl,
        };
      }
      return {
        channel: 'meta_cloud',
        status: 'sent',
        detail: `Delivered via Meta WhatsApp Cloud API (${data?.messages?.[0]?.id || 'ok'})`,
        whatsappUrl,
      };
    } catch (err) {
      return {
        channel: 'meta_cloud',
        status: 'failed_fallback',
        detail: err.message,
        whatsappUrl,
      };
    }
  }

  if (provider === 'twilio') {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    const from = process.env.TWILIO_WHATSAPP_FROM;
    if (!sid || !token || !from) {
      return {
        channel: 'owner_relay',
        status: 'fallback_missing_keys',
        detail: 'Twilio keys missing in .env; ready for 1-click WhatsApp send.',
        whatsappUrl,
      };
    }
    try {
      const auth = Buffer.from(`${sid}:${token}`).toString('base64');
      const body = new URLSearchParams({
        From: from,
        To: `whatsapp:+${normalized}`,
        Body: message,
      });
      const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return {
          channel: 'twilio',
          status: 'failed_fallback',
          detail: data?.message || `HTTP ${resp.status}`,
          whatsappUrl,
        };
      }
      return {
        channel: 'twilio',
        status: 'sent',
        detail: `Sent via Twilio WhatsApp (${data.sid || 'ok'})`,
        whatsappUrl,
      };
    } catch (err) {
      return {
        channel: 'twilio',
        status: 'failed_fallback',
        detail: err.message,
        whatsappUrl,
      };
    }
  }

  return {
    channel: 'owner_relay',
    status: 'queued_for_whatsapp',
    detail: 'Prepared for WhatsApp delivery (connect Meta/Twilio API in .env for background auto-send)',
    whatsappUrl,
  };
}

async function sendWhatsAppOtp({ phone, userName, userCode, otp, shopName }) {
  const message =
    `[${shopName}]\n` +
    `Hello ${userName} (${userCode}),\n` +
    `Your OTP to change your password is: ${otp}\n` +
    `Valid for 10 minutes. Do not share this code with anyone.`;
  return sendWhatsAppMessage({ phone, message, templateOtp: otp });
}

module.exports = { sendWhatsAppMessage, sendWhatsAppOtp, buildWhatsAppShareUrl };
