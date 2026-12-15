export function englishPreviewForBook(bookId,registry){return registry?.books?.find(book=>book.bookId===bookId)?.editions?.en||null;}
