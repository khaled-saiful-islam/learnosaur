import http from "node:http";
import type { AddressInfo } from "node:net";

/**
 * The app behind a line that holds back the reply to one request until `release` is called. The
 * server has already done what was asked by then. Playwright's own routes would keep the cookies.
 */
export async function holdReplyTo(path: string) {
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  let arrived = () => {};
  const waiting = new Promise<void>((resolve) => {
    arrived = resolve;
  });
  const asked: string[] = [];
  const line = http.createServer((question, answer) => {
    const { url, method, headers } = question;
    asked.push(url ?? "");
    const onward = http.request(
      { host: "localhost", port: 5173, path: url, method, headers },
      (reply) => {
        const pass = () => {
          answer.writeHead(reply.statusCode ?? 502, reply.headers);
          reply.pipe(answer);
        };
        if (url !== path) {
          pass();
          return;
        }
        arrived();
        void released.then(pass);
      },
    );
    question.pipe(onward);
  });
  await new Promise<void>((resolve) => line.listen(0, resolve));
  return {
    address: `http://localhost:${String((line.address() as AddressInfo).port)}`,
    /** Every address asked for so far */
    asked,
    waiting,
    release,
    close: () => {
      line.closeAllConnections();
      line.close();
    },
  };
}
