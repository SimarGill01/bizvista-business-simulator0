const fs = require('node:fs/promises');
const path = require('node:path');
const { validateSavedState } = require('./state');

function clone(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function createFileStore(filePath) {
  let state = null;
  let pending = Promise.resolve();

  async function persist(nextState) {
    if (nextState === null) {
      await fs.rm(filePath, { force: true });
      return;
    }
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const temporaryPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    try {
      await fs.writeFile(temporaryPath, JSON.stringify(nextState, null, 2), { flag: 'wx' });
      await fs.rename(temporaryPath, filePath);
    } catch (error) {
      await fs.rm(temporaryPath, { force: true }).catch(() => {});
      throw error;
    }
  }

  function serialize(operation) {
    const result = pending.then(operation);
    pending = result.catch(() => {});
    return result;
  }

  return {
    async initialize() {
      try {
        const content = await fs.readFile(filePath, 'utf8');
        state = validateSavedState(JSON.parse(content));
      } catch (error) {
        if (error.code === 'ENOENT') return;
        throw new Error(`Could not load persisted BizVista state: ${error.message}`, { cause: error });
      }
    },
    async read() {
      await pending;
      return clone(state);
    },
    async update(updater) {
      return serialize(async () => {
        const nextState = await updater(clone(state));
        await persist(nextState);
        state = clone(nextState);
        return clone(state);
      });
    },
    async clear() {
      return serialize(async () => {
        await persist(null);
        state = null;
        return null;
      });
    },
  };
}

module.exports = { createFileStore };
