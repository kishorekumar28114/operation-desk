const collection = require("../../postman/Operation_Desk.postman_collection.json");
const environment = require("../../postman/Operation_Desk.postman_environment.json");

function collectRequests(items, requests = []) {
  for (const item of items) {
    if (item.request) requests.push(item);
    if (item.item) collectRequests(item.item, requests);
  }
  return requests;
}

describe("Postman artifacts", () => {
  test("contain API workflows and required base URL/token variables", () => {
    const requests = collectRequests(collection.item);
    const methodsAndUrls = requests.map(({ request }) => {
      const url = typeof request.url === "string" ? request.url : request.url.raw;
      return `${request.method} ${url}`;
    });

    expect(collection.info.schema).toContain("v2.1.0");
    expect(methodsAndUrls).toEqual(expect.arrayContaining([
      "POST {{baseUrl}}/auth/register",
      "POST {{baseUrl}}/auth/login",
      "GET {{baseUrl}}/auth/me",
      "POST {{baseUrl}}/incidents",
      "PATCH {{baseUrl}}/incidents/{{incidentId}}/status",
      "POST {{baseUrl}}/changes",
      "PATCH {{baseUrl}}/changes/{{changeId}}/review",
      "GET {{baseUrl}}/audit-logs?page=1&limit=20&action=INCIDENT_CREATED",
      "GET {{baseUrl}}/dashboard/summary",
    ]));
    expect(requests.map(({ name }) => name)).toContain("Invalid status transition (409)");

    const environmentKeys = environment.values.map((entry) => entry.key);
    expect(environmentKeys).toEqual(expect.arrayContaining([
      "baseUrl",
      "jwtAccessToken",
      "adminAccessToken",
      "managerAccessToken",
      "developerAccessToken",
    ]));
  });
});
