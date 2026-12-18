Here's the tooling I used for [this
migration](https://ry4an.org/unblog/post/apache_to_cloudfront/).

# Usage

Update redirects in [index.js](index.js).

Then run [upload-function.sh](upload-function.sh).

Then publish a new version of the function in lambda.

Then update the "behavior" to point to that version of the function.

# Updating the Lambda runtime

The function is Lambda@Edge, so a runtime change only takes effect once a
new version is published and the CloudFront behavior points at it.

Check the current runtime:

    aws --region us-east-1 lambda get-function-configuration \
      --function-name ry4anorgRedirects --query Runtime

Set the new runtime on `$LATEST` and wait for the update to finish:

    aws --region us-east-1 lambda update-function-configuration \
      --function-name ry4anorgRedirects --runtime nodejs26.x
    aws --region us-east-1 lambda wait function-updated \
      --function-name ry4anorgRedirects

If AWS rejects the runtime name, it isn't available yet (Lambda@Edge can lag
behind regular Lambda).

Publish a new version and note the `FunctionArn` (ends in `:N`):

    aws --region us-east-1 lambda publish-version \
      --function-name ry4anorgRedirects

Then in CloudFront, edit the distribution's behavior and replace the Lambda
function association with the new `:N` ARN. To roll back, point it at the
previous version's ARN.

The handler in [index.js](index.js) is `async` and returns its response;
Node.js 24+ runtimes no longer support callback-style handlers.

# Test events

[test-events.json](test-events.json) holds the function's shareable Lambda
console test events, keyed by name, one per code path in
[index.js](index.js). They also live in the `lambda-testevent-schemas`
EventBridge registry (us-east-1), which is where the console reads them from.

To run one against a published version from the command line:

    jq '.publicDo410Gone' test-events.json > /tmp/event.json
    aws --region us-east-1 lambda invoke --function-name ry4anorgRedirects:14 \
      --cli-binary-format raw-in-base64-out --payload fileb:///tmp/event.json \
      /dev/stdout
