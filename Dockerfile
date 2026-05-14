# Minimal wrapper for n8n on Railway (dynamic PORT).
# WAHA is deployed as a separate Railway service from image devlikeapro/waha:latest — see README.md.
FROM n8nio/n8n:latest

USER root
COPY scripts/railway-n8n-entrypoint.sh /railway-n8n-entrypoint.sh
RUN chmod +x /railway-n8n-entrypoint.sh \
  && chown node:node /railway-n8n-entrypoint.sh

USER node
ENTRYPOINT ["/railway-n8n-entrypoint.sh"]
CMD ["n8n", "start"]
