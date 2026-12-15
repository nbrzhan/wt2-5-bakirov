# Gatefold · Подготовка к защите A1

## Как показать ошибку в форме

Запусти `npm start` и открой [историю](http://127.0.0.1:3000/history). Запомни последнюю запись. В Postman выбери **Invalid form** и нажми Send. В терминале тот же запрос можно выполнить так.

```sh
curl -i -d 'basePrice=10000&quantity=0&buyerType=student&daysBefore=30' http://127.0.0.1:3000/calculate
```

Ожидается **400 Bad Request** и HTML с сохранёнными значениями. В обычной форме браузер сам блокирует ноль из-за `min="1"`. Запрос из терминала показывает, почему сервер тоже должен проверять данные.

| Где открыть код | Что показать и объяснить |
| --- | --- |
| `server.js`, строки 66–73 | Node вызывает обработчик с объектами запроса и ответа. Таймер запускается сразу. Лог появится по событию finish. |
| `server.js`, 79–96 и 44–51 | Из URL берётся pathname. В Map находится ключ POST /calculate и соответствующая функция postForm. |
| `server.js`, 24–31 и `lib/http-utils.js`, readBody | Тело приходит частями. Код считает байты, объединяет буферы и разбирает строку через URLSearchParams. Слишком большое тело получает 413. |
| `lib/validate.js`, validate | Строка «0» присутствует и содержит цифру. После преобразования в число она меньше минимума 1. В errors.quantity попадает сообщение. Проверка остальных полей продолжается. |
| `server.js`, 12–21 | При ok равном false метод sendHtml возвращает 400. Ранний return останавливает обработку до calculate и storage.append. |
| `lib/views.js`, form и field | Исходные значения возвращаются в поля. Текст экранируется, рядом с некорректным полем выводится причина. |
| Терминал и /history | В логе видны метод, путь, 400 и длительность. В истории нет новой записи. |

**Контрольный пример.** Поменяй quantity на 10. При исходной цене 10 000 ₸ студент платит 8 000 ₸. За раннее бронирование цена уменьшается до 6 800 ₸. Групповая скидка даёт 6 120 ₸ за билет. Сбор равен 61 200 × 0,05 = 3 060 ₸. Итог 64 260 ₸. Если поставить 29 дней, ранняя скидка исчезнет, итог станет 75 600 ₸.

## Ten short answers for the oral defense

1. **What are createServer, req and res?** createServer registers a request listener. The incoming message carries the method, URL, headers and a readable stream. The response object sends a status, headers and body. The network can deliver the body in several chunks.
2. **GET and POST.** GET usually reads a resource using a URL and query string. HTTP defines it as safe and idempotent. POST submits a body for processing and may create new state each time. A1 requires recording every calculation, so repeating this GET also adds a history entry. For an API where saving is the main operation, use POST.
3. **Content-Type.** It tells the recipient how to interpret the bytes. Sending HTML as text/plain displays the tags as text.
4. **Status codes.** Invalid quantity gives 400, a missing path gives 404, a wrong method gives 405 with Allow, and an oversized body gives 413. A 200 would tell clients the operation succeeded.
5. **Event loop.** Node schedules callbacks on the JavaScript thread. A synchronous file read blocks other callbacks. Awaiting a file promise lets the loop serve other requests.
6. **Dependencies.** Runtime packages belong in dependencies, development tools in devDependencies. The lockfile pins the dependency tree. npm recreates node_modules locally. This project uses built-in modules.
7. **Modules.** An export exposes a binding and import makes it available in another module. Node normally evaluates an ES module once per resolved URL in a process and reuses it.
8. **Client validation.** Any HTTP client can send a request without opening the page. The invalid form example above shows why validation belongs on the server too.
9. **PORT.** An environment variable lets the same code run on different ports. The default is 3000. Try PORT=3100 npm start.
10. **Pure function.** Equal inputs give equal results without observable side effects. The calculator has no file, clock, console or HTTP access. node:test can compare its output directly with a hand calculation.

## Тренировка изменения кода

- **Новая граница.** На тренировочной копии поменяй порог группы с 10 до 12. Сначала проверь, какие тесты падают. Обнови текст правила в views.js и добавь проверки для 11 и 12 билетов. При базовой цене 1 000 ₸, обычном покупателе и 5 днях до события ожидаются 11 550 ₸ и 11 340 ₸. Перед сдачей оставь исходное правило 10+.
- **Заголовок X-Response-Time.** В обработчике запроса оберни res.writeHead, сохрани привязку this и установи заголовок перед вызовом оригинала. Измеряй время до отправки заголовков. В finish менять заголовки уже поздно. Проверь через curl -i.
- **Фильтр истории.** Проверь query.category по списку buyers. Сначала отфильтруй записи по result.category, затем примени limit. Проверь ситуацию, когда самые новые записи принадлежат другой категории.
- **Новое поле.** Добавь числовое правило в limits, поле в шаблон, значение в seed и обработку в калькулятор. Обнови примеры запросов и тесты. Продумай, как читать старые записи, в которых нового поля ещё нет.

Перед защитой самостоятельно повтори пример, объясни каждый переход и запусти `npm test`. Правила курса требуют личного участия в написании кода и раскрытия использования ИИ.
