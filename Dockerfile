FROM python:3.13.18-slim-bookworm AS build
COPY --from=ghcr.io/astral-sh/uv:0.13.15 /uv /usr/local/bin/uv
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

FROM python:3.13.18-slim-bookworm
WORKDIR /app
ENV PATH="/app/.venv/bin:$PATH" HOME=/tmp
COPY --from=build /app/.venv /app/.venv
COPY src src
COPY sql sql
COPY web web
COPY data/report data/report
COPY data/sources.json data/
COPY .streamlit/config.toml .streamlit/
COPY app.py .
USER 10001
EXPOSE 8501
CMD ["streamlit","run","app.py","--server.address=0.0.0.0","--server.headless=true"]
