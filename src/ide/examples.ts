// Starter programs for the Python IDE (the Examples menu). Code is English Python; titles are Dari and Pashto.
export interface Example { id: string; title: { fa: string; ps: string }; code: string; input?: string }

export const EXAMPLES: Example[] = [
  { id: "hello", title: { fa: "سلام دنیا", ps: "سلام نړۍ" }, code: `# Your first program: press Run
name = "Barfi"
print(f"Salam! I am {name}.")
print("2 + 3 =", 2 + 3)
` },
  { id: "input", title: { fa: "سؤال از کاربر (input)", ps: "له کاروونکي پوښتنه (input)" }, input: "Zahra\n16", code: `# Type answers in the input box, one per line
name = input("Name? ")
age = int(input("Age? "))
print(f"{name}, next year you will be {age + 1}.")
` },
  { id: "loop", title: { fa: "جدول ضرب (حلقه)", ps: "د ضرب جدول (حلقه)" }, code: `n = 7
for i in range(1, 11):
    print(f"{n} x {i} = {n * i}")
` },
  { id: "list", title: { fa: "فهرست و میانگین", ps: "لړلیک او اوسط" }, code: `scores = [85, 92, 78, 95, 88]
print("highest:", max(scores))
print("average:", round(sum(scores) / len(scores), 1))
passed = [s for s in scores if s >= 80]
print("passed:", passed)
` },
  { id: "dict", title: { fa: "شمردن کلمه‌ها (dict)", ps: "د کلیمو شمېرل (dict)" }, code: `text = "salam salam barfi learn python with barfi"
counts = {}
for word in text.split():
    counts[word] = counts.get(word, 0) + 1
for word, n in sorted(counts.items(), key=lambda p: -p[1]):
    print(word, n)
` },
  { id: "func", title: { fa: "تابع و بازگشت", ps: "فنکشن او بیا راګرځېدنه" }, code: `def factorial(n):
    """n! = 1 * 2 * ... * n"""
    if n <= 1:
        return 1
    return n * factorial(n - 1)

for k in range(1, 8):
    print(k, factorial(k))
` },
  { id: "class", title: { fa: "کلاس (شیءگرایی)", ps: "کلاس (شي‌پالنه)" }, code: `class Account:
    def __init__(self, owner, balance=0):
        self.owner = owner
        self.balance = balance

    def deposit(self, amount):
        self.balance += amount
        return self.balance

    def __str__(self):
        return f"{self.owner}: {self.balance} AFN"

acc = Account("Omid")
acc.deposit(500)
acc.deposit(250)
print(acc)
` },
  { id: "errors", title: { fa: "مدیریت خطا (try)", ps: "د تېروتنې سمبالول (try)" }, input: "10\n0", code: `a = int(input("a? "))
b = int(input("b? "))
try:
    print(a / b)
except ZeroDivisionError:
    print("Cannot divide by zero!")
finally:
    print("done")
` },
  { id: "game", title: { fa: "بازی حدس عدد", ps: "د شمېرې اټکل لوبه" }, input: "50\n25\n37\n31\n34", code: `import random
random.seed(7)  # same secret every run, so the sample input works
secret = random.randint(1, 100)
for tries in range(1, 8):
    guess = int(input("Guess: "))
    if guess == secret:
        print(f"Yes! {secret} in {tries} tries")
        break
    print("higher" if guess < secret else "lower")
else:
    print("The number was", secret)
` },
];
