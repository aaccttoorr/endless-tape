export class Tape {
  selectors = {
    root: '[data-tape]',
    loaderSpinner: '[data-loader-spinner]',
    tapeContent: '[data-tape-content]',
    tapeLoaderSpinner: '[data-tape-content-loader-spinner]',
  }

  stateClasses = {
    isVisible: 'is-visible',
  }

  constructor() {
    this.rootElement = document.querySelector(this.selectors.root)

    if (!this.rootElement) {
      return;
    }

    this.tapeContentElement = this.rootElement.querySelector(this.selectors.tapeContent)
    this.initialLoaderElement = this.rootElement.querySelector('.loader');
    this.tapeLoaderElement = this.rootElement.querySelector('.tape__loader');

    this.ITEMS_PER_LOAD = 10;
    this.currentPage = 1;
    this.isLoading = false;
    this.hasMore = true;

    this.mediaObserver = null;
    this.scrollObserver = null;
    this.sentinel = null;

    this.bindEvents()
  }

  fetchPosts(page, limit = this.ITEMS_PER_LOAD) {
    return new Promise((resolve) => {
      setTimeout(() => {
        const posts = [];
        const startId = (page - 1) * limit + 1;

        for (let i = 0; i < limit; i++) {
          const id = startId + i;

          const isImage = id % 3 !== 0;
          const media = isImage
            ? {
              type: 'image',
              url: `https://placehold.co/400x300?id=${id}`
            }
            : {
              type: 'video',
              url: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4'
            };

          posts.push({
            id,
            title: `Пост #${id}`,
            description: `Описание поста №${id}. парампарарам.`,
            media,
            date: new Date(Date.now() - Math.floor(Math.random() * 30 * 24 * 60 * 60 * 1000))
              .toISOString()
              .split('T')[0],
            author: `Автор ${id % 7 || 1}`
          });
        }

        // УБИРАЕМ ОГРАНИЧЕНИЕ - всегда возвращаем hasMore: true
        resolve({posts, hasMore: true});
      }, 1500);
    });
  }

  createPostElement(post) {
    const postEl = document.createElement('article');
    postEl.className = 'tape__content-post post';
    postEl.dataset.loaded = 'false';
    postEl.dataset.mediaType = post.media.type;
    postEl.dataset.mediaUrl = post.media.url;

    const placeholder = document.createElement('div');
    placeholder.className = 'media-placeholder';
    placeholder.textContent = 'Медиа загружается...';

    postEl.innerHTML = `
      <h2 class="post__title">${post.title}</h2>
      <p class="post__description">${post.description}</p>
      <div class="post__image">${placeholder.outerHTML}</div>
      <div class="post__author"><time>${post.date}</time> | <cite>Автор: ${post.author}</cite></div>
    `;

    return postEl;
  }

  async loadPosts() {
    if (this.isLoading || !this.hasMore) return;

    this.isLoading = true;

    if (this.currentPage === 1) {
      this.showElement(this.initialLoaderElement);
    } else {
      this.showElement(this.tapeLoaderElement);
    }

    try {
      const { posts, hasMore } = await this.fetchPosts(this.currentPage, this.ITEMS_PER_LOAD);
      this.hasMore = hasMore;

      if (this.sentinel && this.scrollObserver) {
        this.scrollObserver.unobserve(this.sentinel);
      }

      posts.forEach(post => {
        const el = this.createPostElement(post);
        this.tapeContentElement.insertBefore(el, this.sentinel);
        this.mediaObserver.observe(el);
      });

      this.currentPage++;

    } catch (err) {
      console.error('Ошибка загрузки:', err);
    } finally {
      this.isLoading = false;
      this.hideLoadingIndicators();

      if (this.sentinel && this.scrollObserver && this.hasMore) {
        this.scrollObserver.observe(this.sentinel);
      }
    }
  }

  showElement(element) {
    if (element) {
      element.classList.add(this.stateClasses.isVisible);
    }
  }

  hideElement(element) {
    if (element) {
      element.classList.remove(this.stateClasses.isVisible);
    }
  }

  hideLoadingIndicators() {
    this.hideElement(this.initialLoaderElement);
    this.hideElement(this.tapeLoaderElement);
  }

  setupInfiniteScroll() {
    this.sentinel = document.createElement('div');
    this.sentinel.id = 'scroll-sentinel';
    this.sentinel.style.height = '20px';
    this.tapeContentElement.appendChild(this.sentinel);

    this.scrollObserver = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && this.hasMore && !this.isLoading) {
        console.log('Sentinel виден, загружаем посты...');
        this.loadPosts();
      }
    }, {
      rootMargin: '200px',
      threshold: 0.1
    });

    this.scrollObserver.observe(this.sentinel);
  }

  bindEvents() {
    this.mediaObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const post = entry.target;
          if (post.dataset.loaded === 'true') return;

          const type = post.dataset.mediaType;
          const url = post.dataset.mediaUrl;
          const container = post.querySelector('.post__image');

          if (type === 'image') {
            const img = document.createElement('img');
            img.alt = 'Изображение к посту';
            img.onload = () => {
              post.dataset.loaded = 'true';
              container.innerHTML = '';
              container.appendChild(img);
            };
            img.onerror = () => {
              container.innerHTML = '<div class="media-placeholder error">Ошибка загрузки изображения</div>';
            };
            img.src = url;
          } else if (type === 'video') {
            const video = document.createElement('video');
            video.controls = true;
            video.preload = 'none';
            video.innerHTML = `<source src="${url}" type="video/mp4">Ваш браузер не поддерживает видео.`;
            video.onloadeddata = () => {
              post.dataset.loaded = 'true';
              container.innerHTML = '';
              container.appendChild(video);
            };
            video.onerror = () => {
              container.innerHTML = '<div class="media-placeholder error">Ошибка загрузки видео</div>';
            };
            video.load();
          }

          this.mediaObserver.unobserve(post);
        }
      });
    }, { threshold: 0.1 });

    this.loadPosts();
    this.setupInfiniteScroll();
  }
}