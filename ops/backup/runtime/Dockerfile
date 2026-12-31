FROM postgres:17-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv ca-certificates \
    && python3 -m venv /opt/backup-venv \
    && /opt/backup-venv/bin/pip install --no-cache-dir google-cloud-storage==3.7.0 google-crc32c==1.7.1 \
    && rm -rf /var/lib/apt/lists/*
COPY backup.py restore_check.py /opt/
USER postgres
ENTRYPOINT ["/opt/backup-venv/bin/python", "/opt/backup.py"]
