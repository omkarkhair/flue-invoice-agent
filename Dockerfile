# Cloudflare Sandbox container for PDF rendering. The base image tag must
# match the @cloudflare/sandbox version in package.json.
FROM docker.io/cloudflare/sandbox:0.12.14

# pandoc turns Markdown into HTML; weasyprint renders that HTML to PDF.
RUN apt-get update \
 && apt-get install -y --no-install-recommends pandoc weasyprint \
 && rm -rf /var/lib/apt/lists/*

COPY sandbox/invoice.css /opt/invoice.css
