const path = require('node:path');
const { createApp } = require('./app');

const port = Number(process.env.PORT) || 5000;
const app = createApp({
  stateFile: process.env.BIZVISTA_STATE_FILE
    ? path.resolve(process.env.BIZVISTA_STATE_FILE)
    : undefined,
});

app.locals.ready
  .then(() => {
    app.listen(port, () => {
      console.log(`BizVista API listening on http://localhost:${port}`);
    });
  })
  .catch((error) => {
    console.error('BizVista API could not start:', error);
    process.exitCode = 1;
  });
