const { PAGE_SIZE_DEFAULT, PAGE_SIZE_MAX } = require('../config/constants');

function parsePagination(query = {}) {
  let take = parseInt(query.limit, 10);

  if (Number.isNaN(take) || take < 1) {
    take = PAGE_SIZE_DEFAULT;
  }
  if (take > PAGE_SIZE_MAX) {
    take = PAGE_SIZE_MAX;
  }

  const cursor = query.cursor || undefined;

  return { take, cursor };
}

module.exports = { parsePagination };
