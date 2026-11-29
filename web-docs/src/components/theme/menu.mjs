export const closeOnLink = (details) => {
  details.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('a')) {
      details.open = false;
    }
  });
};
