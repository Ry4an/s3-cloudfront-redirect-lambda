Here's the tooling I used for [this
migration](https://ry4an.org/unblog/post/apache_to_cloudfront/).

# Usage

Update redirects in [index.js](index.js).

Then run [upload-function.sh](upload-function.sh).

Then publish a new version of the function in lambda.

Then update the "behavior" to point to that version of the function.
