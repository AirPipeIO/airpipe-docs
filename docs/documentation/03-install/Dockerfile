FROM alpine:latest

# Pin a specific version (docker build --build-arg AIRPIPE_VERSION=3.29.1 .)
# or leave empty to pull the latest at build time from download.airpipe.io.
ARG AIRPIPE_VERSION=""

# The API key is not baked into the image: pass it when the container starts
# (docker run -e AIRPIPE_API_KEY ...), so it never sits in an image layer.

WORKDIR /app

RUN apk add --no-cache curl nano

# The current release number. Docker fetches it on every build and reuses the
# layers below only while it is unchanged, so building again after a release
# installs the new release instead of keeping the cached older binary.
ADD https://download.airpipe.io/latest.version /tmp/latest.version

# curl -f stops the build on a version that does not exist, and the published
# checksum stops it on a download that did not arrive whole.
RUN VERSION="${AIRPIPE_VERSION:-$(cat /tmp/latest.version)}" && \
    ARCH=$(uname -m) && \
    if [ "$ARCH" = "arm64" ]; then ARCH=aarch64; fi && \
    if [ "$ARCH" != "x86_64" ] && [ "$ARCH" != "aarch64" ]; then \
        echo "Unsupported architecture: ${ARCH}" && exit 1; \
    fi && \
    echo "Installing Air Pipe ${VERSION} for ${ARCH}" && \
    cd /tmp && \
    curl -fsSL -o airpipe "https://download.airpipe.io/${VERSION}/linux/${ARCH}/airpipe" && \
    curl -fsSL -o airpipe.sha256 "https://download.airpipe.io/${VERSION}/linux/${ARCH}/airpipe.sha256" && \
    sha256sum -c airpipe.sha256 && \
    install -m 755 airpipe /app/agent && \
    rm airpipe airpipe.sha256

# UPDATE to your config directory
COPY configs /app/configs

LABEL org.opencontainers.image.title="airpipe" \
      org.opencontainers.image.version="${AIRPIPE_VERSION:-latest}" \
      org.opencontainers.image.source="https://download.airpipe.io"

# 4111 is the default http port used
EXPOSE 4111

CMD ["/app/agent", "server", "--config-dir", "configs/"]

# example build & run commands
# docker build -t my-airpipe-image .                                  # latest
# docker build --build-arg AIRPIPE_VERSION=3.29.1 -t my-airpipe-image . # pinned
# docker run -d -p 4111:4111 -e AIRPIPE_API_KEY my-airpipe-image      # key from your shell
