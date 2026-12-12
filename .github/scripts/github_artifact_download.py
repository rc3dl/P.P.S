#!/usr/bin/env python3
"""Download GitHub Actions artifacts without leaking GitHub credentials to redirect hosts."""
from urllib.error import HTTPError
from urllib.parse import urlsplit
import re
from urllib.request import HTTPRedirectHandler, Request, build_opener, urlopen

USER_AGENT = "pps-github-artifact-download"
REDIRECTS = {301, 302, 303, 307, 308}


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def open_artifact_download(url, token, timeout=90):
    initial = urlsplit(url)
    if (initial.scheme != "https" or initial.hostname != "api.github.com" or initial.username or initial.password or not re.fullmatch(r"/repos/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/actions/artifacts/[0-9]+/zip", initial.path)):
        raise SystemExit("BLOCKED: artifact download must begin at the authenticated GitHub API")
    request = Request(url, headers={
        "Accept": "application/vnd.github+json",
        "Authorization": "Bearer " + token,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": USER_AGENT,
    })
    try:
        return build_opener(_NoRedirect).open(request, timeout=timeout)
    except HTTPError as response:
        if response.code not in REDIRECTS:
            raise
        location = response.headers.get("Location")
        response.close()
        if not location:
            raise SystemExit("BLOCKED: GitHub artifact redirect did not include a Location")
    for _ in range(5):
        target = urlsplit(location)
        if target.scheme != "https" or not target.netloc or target.username or target.password:
            raise SystemExit("BLOCKED: GitHub artifact redirect target is not a safe HTTPS URL")
        # Deliberately omit Authorization and GitHub API headers after leaving api.github.com.
        request = Request(location, headers={"User-Agent": USER_AGENT})
        try:
            return urlopen(request, timeout=timeout)
        except HTTPError as response:
            if response.code not in REDIRECTS:
                raise
            next_location = response.headers.get("Location")
            response.close()
            if not next_location:
                raise SystemExit("BLOCKED: artifact storage redirect did not include a Location")
            location = next_location
    raise SystemExit("BLOCKED: too many redirects while downloading GitHub artifact")


def download_artifact_bytes(url, token, timeout=90):
    with open_artifact_download(url, token, timeout) as response:
        return response.read()


def download_artifact_to(url, token, target, timeout=90):
    with open_artifact_download(url, token, timeout) as response, open(target, "wb") as output:
        while True:
            chunk = response.read(1024 * 1024)
            if not chunk:
                break
            output.write(chunk)
