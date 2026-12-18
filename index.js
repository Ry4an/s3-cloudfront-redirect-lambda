"use strict";

const path = require("path");

const GONE_PAGE_URL = "https://ry4an.org/unblog/gone/";
const GONE_FALLBACK_BODY = "<!DOCTYPE html><html><head><title>410 Gone</title></head>" +
    "<body><h1>410 Gone</h1><p>The page you're trying to reach has been " +
    "intentionally removed.</p><p><a href=\"https://ry4an.org/unblog/\">Ry4an's Unblog</a>" +
    "</p></body></html>";
// Cached across invocations in the same container.
let goneBodyCache = null;

async function goneBody() {
    if (goneBodyCache === null) {
        try {
            const res = await fetch(GONE_PAGE_URL, { signal: AbortSignal.timeout(2000) });
            if (!res.ok) {
                throw new Error("status " + res.status);
            }
            goneBodyCache = await res.text();
        } catch (err) {
            console.log("Gone page fetch failed, using fallback: ", String(err));
            return GONE_FALLBACK_BODY;
        }
    }
    return goneBodyCache;
}

exports.handler = async (event) => {
    const request = event.Records[0].cf.request;
    const INDEX_DOCUMENT = "index.html";
    const PREFERRED_HOST = "ry4an.org";
    const host = request.headers.host[0].value;
    const query = request.querystring ? "?" + request.querystring : "";
    const parsed_path = path.parse(request.uri);
    const REPLACEMENTS = [
        { before: /^\/unblog\/UnBlog\/(\d\d\d\d-\d\d-\d\d).*/,
          after: "/unblog/post/$1/" },
        { before: /^\/unblog\/Resume.*/,
          after: "/unblog/resume/" },
        { before: /^\/unblog\/InRemembrance.*/,
          after: "/unblog/post/eulogy-for-a-good-server/" },
        { before: /^\/unblog\/Ry4anBrase.*/,
          after: "/unblog/about/" },
        { before: /^\/unblog\/UnBlog\/?$/,
          after: "/unblog/" },
        { before: /^\/unblog\/threads.html$/,
          after: "/unblog/" },
        // Old mailing-list archive message URLs, verified against Wayback snapshots.
        { before: /^\/unblog\/msg00022.html$/,
          after: "/unblog/post/2003-09-09/" },
        { before: /^\/unblog\/msg00026.html$/,
          after: "/unblog/post/2003-09-22/" },
        { before: /^\/unblog\/msg00038.html$/,
          after: "/unblog/post/2004-01-25/" },
        { before: /^\/unblog\/msg00076.html$/,
          after: "/unblog/post/2004-06-05/" },
        { before: /^\/unblog\/RecentChanges$/,
          after: "/unblog/rss.xml" },
        { before: /^\/rss.xml$/,
          after: "/unblog/rss.xml" },
        { before: /^\/unblog\/atom\/?$/,
          after: "/unblog/rss.xml" },
        { before: /^\/unblog\/atom.atom.*/,
          after: "/unblog/rss.xml" },
        { before: /^\/resume\/?$/,
          after: "/unblog/resume/" },
        { before: /^\/resume\/index.html$/,
          after: "/unblog/resume/" },
        { before: /^\/resume\/skills-and-chronology.txt.*/,
          after: "/unblog/resume/" },
        { before: /^\/pepermail\/unblog.*$/,
          after: "/unblog/" },
        { before: /^\/resume.html.*/,
          after: "/unblog/resume/" },
        { before: /^\/projects\/?$/,
          after: "/unblog/" },
        { before: /^\/surveillance\/.*$/,
          after: "/unblog/post/mpls-surveillance-shut-down/" },
        { before: /^\/unblog\/perlmimio-2002-04-21.tar.gz$/,
          after: "/unblog/post/2003-04-21/" },
        { before: /^\/unblog\/WikiChump-1.0.tar.gz$/,
          after: "/unblog/attachments/2003-07-14-wikichump.tar.gz" },
        { before: /^\/unblog\/Net-Friends-1.01.tar.gz$/,
          after: "/unblog/attachments/2004-01-11-Net-Friends-1.00.tar.gz" },
        { before: /^\/home\/?$/,
          after: "/unblog/" },
        { before: /^\/unblog\/static\/attachments\/2004-07-22-remote-color-bashrc$/,
          after: "/unblog/attachments/2004-07-22-remote-color-bashrc.sh" },
        { before: /^\/unblog\/static\/attachments\/2003-06-08-savelinks$/,
          after: "/unblog/attachments/2003-06-08-savelinks.sh" },
        { before: /^\/unblog\/static\/attachments\/(.*)$/,
          after: "/unblog/attachments/$1" },
        { before: /^\/s\//,
          after: "http://short.brase.com/" },
        { before: /^\/262\//,
          after: "http://www.troop262.org/" },
        { before: /^\/hg\/resume\/rev\//,
          after: "https://hglab.io/ry4an/resume/commits/" },
        { before: /^\/hg\/resume.*/,
          after: "https://hglab.io/ry4an/resume" },
        { before: /^\/hg\/unblog.*/,
          after: "https://github.com/Ry4an/unblog" },
        { before: /^\/hg\/calendarboard.*/,
          after: "https://github.com/Ry4an/calendarboard" }
    ];
    // Intentionally removed content: answer 410 with the gone page as the body.
    const GONE = [
        /^\/hg\/dotfiles.*/,
        /^\/hg\/ad2kinesis.*/
    ];
    if (GONE.some((pattern) => pattern.test(request.uri))) {
        const goneResponse = {
            status: "410",
            statusDescription: "Gone",
            headers: {
                "content-type": [{
                    key: "Content-Type",
                    value: "text/html; charset=utf-8"
                }]
            },
            body: await goneBody()
        };
        console.log("Gone: ", JSON.stringify(request));
        return goneResponse;
    }
    let changed = false;
    let replacementResult = null;
    for (let replacement of REPLACEMENTS) {
        replacementResult = request.uri.replace(replacement.before, replacement.after);
        if (replacementResult != request.uri) { // change made
            changed = true;
            break;
        }
    }
    if (changed) {  // REPLACEMENTS match
        if (replacementResult.charAt(0) == "/") {
            replacementResult = "https://" + PREFERRED_HOST + replacementResult;
        }
        const replacementResponse = {
            status: "301",
            statusDescription: "Moved Permanently",
            headers: {
                location: [{
                    key: "Location",
                    value: replacementResult + query
                }]
            }
        };
        console.log("Replacement: ", JSON.stringify(request),
                    "Response: ", JSON.stringify(replacementResponse));
        return replacementResponse;
    } else if (host != PREFERRED_HOST) {
        const hostResponse = {
            status: "301",
            statusDescription: "Moved Permanently",
            headers: {
                location: [{
                    key: "Location",
                    value: "https://" + PREFERRED_HOST + request.uri + query
                }]
            }
        };
        console.log("Canonicalize host: ", JSON.stringify(request),
                    "Response: ", JSON.stringify(hostResponse));
        return hostResponse;
    } else if (request.uri.endsWith("/")) { // directory request
        // append index.html and continue request
        request.uri += INDEX_DOCUMENT;
        console.log("Added index document: ", JSON.stringify(request));
        return request;
    } else if (parsed_path.ext === "") { // no file extension
        const dirResponse = {
            status: "301",
            statusDescription: "Moved Permanently",
            headers: {
                location: [{
                    key: "Location",
                    value: "https://" + PREFERRED_HOST + request.uri + "/" + query
                }]
            }
        };
        console.log("Append trailing slash: ", JSON.stringify(request),
                    "Response: ", JSON.stringify(dirResponse));
        return dirResponse;
    } else {
        console.log("No Change: ", JSON.stringify(request));
        return request; // no change
    }
};



