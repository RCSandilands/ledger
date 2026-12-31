package app.ledger.fitness

import java.time.LocalDate
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

val DAY: LocalDate = LocalDate.parse("2026-12-26")
fun sample(date: String = "2026-12-26", light: Boolean = false, first: String = date) = """{"v":2,"accent":"#F4C02E","light":$light,
 "days":[{"date":"$first","top":"Today, week 3 of 12","big":"Lower body 1","sub":"9 exercises, about 50 minutes","kind":"train"},{"date":"${LocalDate.parse(first).plusDays(1)}","top":"Week 3 of 12","big":"Rest day","sub":"","kind":"rest"},{"date":"${LocalDate.parse(first).plusDays(2)}","top":"Week 3 of 12","big":"Upper body 2","sub":"8 exercises, about 45 minutes","kind":"train"}],
 "now":{"date":"$date","kcal":[645,2300],"prot":[39,150],"carb":[105,250],"fat":[11,75],"water":[1200,2000],"steps":[6000,8000],"sleep":{"h":6.5,"goal":8,"deep":62,"rem":95,"light":210,"awake":23,"score":78,"from":"23:20","to":"06:40"},"train":[0,1],"week":{"done":2,"goal":4,"days":[0,0,1,0,1,0,0],"today":5},"streak":7,"weight":{"kg":70,"d":-0.6,"pts":[71.9,71.5,71.6,71.0,70.7,70.9,70.4,70.2,70]},"body":{"date":"2026-12-24","kg":70,"fat":18.2,"muscle":33.1,"water":41.0,"bmr":1650,"pts":{"fat":[19.4,19.1,18.8,18.6,18.2],"muscle":[32.4,32.6,32.6,32.9,33.1]}},"habits":[{"id":"x","name":"Stretch","done":false},{"id":"y","name":"Read for ten minutes","done":true},{"id":"z","name":"No screens after ten","done":false},{"id":"q","name":"Vitamin D","done":true},{"id":"r","name":"Walk at lunch","done":false}],"ready":{"v":82,"word":"Good to go"},"muscles":["Chest","Triceps"]}}"""

/** The same with everything version 2.2 added. `top` puts it beside `now` in place of in it. */
fun full(date: String = "2026-12-26", light: Boolean = false, first: String = date, live: Boolean = false, top: Boolean = false): String {
    val d = LocalDate.parse(date); val j = JSONObject(sample(date, light, first)); val to = if (top) j else j.getJSONObject("now"); j.getJSONObject("now").remove("ready")
    val more = JSONObject("""{"ready":{"word":"Good to go","line":"Slept 7 h 40 and resting heart rate is normal"},
     "meals":[{"slot":"b","slotName":"Breakfast","name":"Porridge with berries","kcal":380,"mins":10,"link":"#/recipe/porridge-berries","done":true},{"slot":"l","slotName":"Lunch","name":"Chicken and avocado wrap","kcal":520,"mins":15,"link":"#/recipe/chicken-wrap","done":false},{"slot":"d","slotName":"Dinner","name":"Chilli","kcal":540,"mins":35,"link":"#/recipe/chilli","done":false}],
     "shop":{"n":18,"got":5,"items":[{"k":"onion","name":"Onions","amount":"3","got":false},{"k":"tinned-tomatoes","name":"Tinned chopped tomatoes","amount":"2 tins","got":false},{"k":"mince","name":"Lean beef mince","amount":"500 g","got":false},{"k":"beans","name":"Kidney beans","amount":"1 tin","got":false},{"k":"yoghurt","name":"Greek yoghurt","amount":"500 g","got":false},{"k":"spinach","name":"Spinach","amount":"200 g","got":false},{"k":"eggs","name":"Eggs","amount":"6","got":false},{"k":"oats","name":"Porridge oats","amount":"1 kg","got":false},{"k":"wraps","name":"Wholemeal wraps","amount":"8","got":false},{"k":"milk","name":"Milk","amount":"2 l","got":true}]},
     "budget":{"spent":42.5,"goal":80,"left":37.5,"word":"£37.50 left this week","days":3},"plan":{"name":"Strong at home","week":3,"weeks":12,"done":7,"total":36},
     "month":{"title":"${d.month.getDisplayName(java.time.format.TextStyle.FULL, java.util.Locale.UK)}","first":${d.withDayOfMonth(1).dayOfWeek.value - 1},"days":[${(1..d.lengthOfMonth()).joinToString { if (it > d.dayOfMonth) "0" else if (it % 7 == 3) "2" else if (it % 7 == 1 || it % 7 == 5) "1" else "0" }}],"today":${d.dayOfMonth}},
     "caf":{"d":[[140,-960],[140,480],[75,${java.time.LocalTime.now().toSecondOfDay() / 60 - 70}]],"half":5,"bed":1390},"goals":[{"name":"Squat, 100 kg","k":"lift","f":0.62,"now":"87.5 kg","to":"100 kg","done":false,"say":"41 days left"},{"name":"Run 100 km","k":"run","f":0.48,"now":"48 km","to":"100 km","done":false,"say":"22 days left"},{"name":"8,000 steps a day","k":"steps","f":1,"now":"8,240","to":"8,000","done":true,"say":"Reached"}],
     "live":${if (live) """{"title":"Full body A","ex":"Bench press","set":2,"of":4,"what":"60 kg for 8","next":"Row","rest":0,"done":false}""" else "null"}}""")
    to.put("count", JSONObject().put("name", "Edinburgh half marathon").put("date", d.plusDays(47).toString())); if (!live) to.put("parked", JSONObject().put("name", "Push day").put("done", 5).put("all", 14)); for (k in more.keys()) to.put(k, more.get(k)); return j.toString()
}

@RunWith(RobolectricTestRunner::class)
class GlimpseTest {
    @Test fun more() { for (top in listOf(false, true)) {
        val g = Glimpse(full(live = true, top = top), today = DAY); assertEquals("Slept 7 h 40 and resting heart rate is normal", g.ready?.line); assertEquals("Chicken and avocado wrap", g.meal?.name); assertEquals("recipe/chilli", g.meals[2].to); assertEquals("540 kcal, 35 min", g.meals[2].about)
        assertEquals(13, g.shop?.left); assertEquals("£37.50", g.budget?.big); assertEquals("left this week", g.budget?.rest); assertEquals(3, g.budget?.days); assertEquals("Week 3 of 12", g.plan?.at); assertEquals(26, g.month?.today); assertEquals(31, g.month?.days?.size); assertEquals("Set 2 of 4", g.live?.place); assertFalse(g.live!!.over) } }
    /** A new day: what was about yesterday goes, and what lasts longer stays. */
    @Test fun moreTomorrow() {
        val g = Glimpse(full("2026-12-26", live = true), today = DAY.plusDays(1)); assertNull(g.ready); assertTrue(g.meals.isEmpty()); assertNull(g.live); assertEquals(18, g.shop?.n); assertEquals(2, g.budget?.days); assertEquals(27, g.month?.today); assertEquals(7, g.plan?.done)
        assertNull("the budget's week is over", Glimpse(full(), today = DAY.plusDays(4)).budget); val m = Glimpse(full(), today = LocalDate.parse("2027-01-02")).month!!; assertEquals("January", m.title); assertEquals(4, m.first); assertEquals(0, m.on); assertEquals(2, m.today)
    }
    @Test fun noCalories() { val g = Glimpse("""{"now":{"date":"2026-12-26","meals":[{"name":"Chilli","slotName":"Dinner","mins":35,"link":"javascript:alert(1)"},{"slot":"d"},null],"shop":{"n":0,"items":[]},"budget":{},"month":{"days":[]},"plan":{"name":""},"live":{},"ready":{"v":82,"word":""}}}""", today = DAY); assertEquals("35 min", g.meals.single().about); assertEquals("food", g.meals[0].to); assertNull(g.shop); assertNull(g.budget); assertNull(g.month); assertNull(g.plan); assertNull(g.live); assertNull(g.ready) }
    @Test fun shopTaps() {
        val t = Taps(null); assertTrue(t.add(Taps.shop("tinned-tomatoes", true, 5, DAY))); fun now() = Glimpse(full(), Taps(t.toString()).shown, DAY).shop!!
        assertEquals(6, now().got); assertTrue("stays where it was", now().items[1].let { it.k == "tinned-tomatoes" && it.got }); t.add(Taps.shop("onion", true, 6, DAY)); assertEquals("onion", now().items[0].k); assertEquals("tinned-tomatoes", now().items.last { it.k != "milk" }.k); t.add(Taps.shop("onion", false, 7, DAY)); assertEquals(6, now().got)
        assertEquals("""{"k":"shop","id":"tinned-tomatoes","on":true,"at":5,"date":"2026-12-26"}""", JSONArray(t.take()).getJSONObject(0).toString())
    }
    @Test fun waterUndo() { val t = Taps(null); assertTrue(t.add(Taps.water(-250, 1, DAY))); assertEquals(950.0, Glimpse(sample(), t.shown, DAY).water!!.v, 0.0); t.add(Taps.water(-5000, 2, DAY)); assertEquals(0.0, Glimpse(sample(), t.shown, DAY).water!!.v, 0.0); assertFalse(t.add(Taps.water(0, 1, DAY))); assertFalse(t.add(Taps.water(-5001, 1, DAY))) }
    @Test fun setTaps() {
        val clock = 1_800_000_000_000; val s = Glimpse.plain(full(live = true), clock); val t = Taps(null); t.add(Taps.set(clock + 1000, DAY)); fun now(at: Long = clock + 2000) = Glimpse(s, t.shown, DAY, at).live
        assertEquals(3, now()?.set); assertEquals(1, now()?.sent); assertEquals("""{"k":"set","at":${clock + 1000},"date":"2026-12-26"}""", JSONArray(t.take()).getJSONObject(0).toString()); assertEquals("until the pages answer", 3, now()?.set)
        t.add(Taps.set(clock + 3000, DAY)); t.add(Taps.set(clock + 4000, DAY)); assertTrue(now()!!.over); assertNull("nobody rests for three hours", now(clock + 4 * 3_600_000L)); t.settle(); assertEquals(4, now()?.set); assertEquals("still going after midnight", 2, Glimpse(s, emptyList(), DAY.plusDays(1), clock + 60_000).live?.set)
    }
    /** The figures js/lib/caffeine.js gives for the same drinks. */
    @Test fun caffeine() {
        fun at(day: LocalDate, h: Int, m: Int) = Glimpse("""{"now":{"date":"$DAY"},"caf":{"d":[[140,480],[75,900]],"half":5,"bed":1390}}""", today = day, clock = day.atTime(h, m).atZone(java.time.ZoneId.systemDefault()).toInstant().toEpochMilli()).caf!!
        val x = at(DAY, 18, 0); assertEquals(86.8906, x.level, 0.01); assertEquals(42.4530, x.left, 0.01); assertEquals("23:10", x.bedtime); assertEquals(42.4530, x.on(310.0).level, 0.01)
        val night = at(DAY.plusDays(1), 0, 30); assertEquals("carries on after midnight", x.at(1470.0), night.level, 0.01); assertEquals("the next bedtime", 2830.0, night.sleep, 0.01); assertNull(Glimpse("""{"now":{"date":"$DAY"},"caf":{"d":[[140,480]]}}""", today = DAY.plusDays(4)).caf); assertNull(Glimpse("""{"now":{"date":"$DAY"},"caf":{"d":[["x"],[]]}}""", today = DAY).caf)
    }
    @Test fun goals() { val g = Glimpse(full(), today = DAY); assertEquals(3, g.aims.size); assertEquals("87.5 kg", g.aims[0].short); assertEquals("Reached", g.aims[2].short); val old = Glimpse(full(), today = DAY.plusDays(1)); assertEquals("", old.aims[0].say); assertEquals("Reached", old.aims[2].say) }
    @Test fun sums() { assertEquals("£42.50", money(42.5)); assertEquals("£80", money(80.0)); assertEquals("£1,240", money(1240.0)); val b = Budget(90.0, 80.0, "£10 over this week", 1); assertEquals("£10", b.big); assertEquals("over this week", b.rest); assertEquals(1f, b.part) }
    @Test fun reads() { val g = Glimpse(sample(), today = DAY); assertEquals("Lower body 1", g.day?.big); assertEquals(1200.0, g.water!!.v, 0.0); assertEquals(1655.0, g.kcal!!.left, 0.0); assertEquals(78, g.sleep?.score); assertEquals(5, g.week?.today); assertEquals(listOf("M", "T", "W", "T", "F", "S", "S"), letters(g.week!!, DAY)) }
    @Test fun oldList() { val g = Glimpse("""[{"date":"2026-12-26","top":"Today, about 50 minutes","big":"Legs","sub":"1 of 2 litres"}]""", today = DAY); assertEquals("Legs", g.day?.big); assertEquals("Legs", g.next?.big); assertNull(g.water); assertFalse(g.empty) }
    @Test fun nothing() { for (s in listOf(null, "", "x", "{}", "[]", """{"now":null,"days":null}""", """{"now":{"date":"2026-12-26"}}""", """{"now":{"date":null,"kcal":[null,null],"water":null,"sleep":{"h":null},"week":{"days":null},"weight":{},"body":{},"habits":[null,{"id":null}],"ready":{},"muscles":[null]},"days":[null,{}]}""")) {
        val g = Glimpse(s, today = DAY); assertNull(g.kcal); assertNull(g.water); assertNull(g.sleep); assertNull(g.weight); assertNull(g.body); assertTrue(g.habits.isEmpty()); assertNull(g.ready); assertTrue(g.muscles.isEmpty()); assertNull(g.next); g.rings } }
    @Test fun yesterday() {
        val g = Glimpse(sample("2026-12-25"), today = DAY)
        for (x in listOf(g.kcal, g.prot, g.carb, g.fat, g.water, g.steps, g.train)) assertEquals(0.0, x!!.v, 0.0)
        assertEquals(2300.0, g.kcal!!.goal, 0.0); assertNull(g.sleep); assertNull(g.ready); assertEquals(7, g.streak); assertEquals(70.0, g.kg!!, 0.0); assertEquals(2, g.week?.done); assertEquals(6, g.week?.today); assertTrue(g.habits.none { it.done }); assertEquals("Rest day", g.day?.big); assertEquals("Upper body 2", g.next?.big)
        assertEquals("Tomorrow", named(g.next!!.date, DAY))
    }
    @Test fun newWeek() { val g = Glimpse(sample("2026-12-26"), today = LocalDate.parse("2026-12-28")); assertEquals(0, g.week?.done); assertEquals(0, g.week?.today); assertTrue(g.week!!.days.none { it }); assertEquals("M", letters(g.week, g.today)[0]) }
    @Test fun taps() {
        val t = Taps(null); t.add(Taps.water(250, 1, DAY)); t.add(Taps.habit("x", true, 2, DAY)); t.add(Taps.habit("y", false, 3, DAY)); t.add(Taps.water(500, 0, DAY.minusDays(1)))
        fun now(s: String = sample()) = Glimpse(s, Taps(t.toString()).shown, DAY)
        assertEquals(1450.0, now().water!!.v, 0.0); assertTrue(now().habits[0].done); assertFalse(now().habits[1].done)
        val out = JSONArray(t.take()); assertEquals(4, out.length()); assertEquals("""{"k":"water","ml":250,"at":1,"date":"2026-12-26"}""", out.getJSONObject(0).toString()); assertEquals("[]", t.take())
        assertEquals("still shown until the pages answer", 1450.0, now().water!!.v, 0.0)
        t.add(Taps.water(250, 9, DAY)); t.settle(); val after = JSONObject(sample()).apply { getJSONObject("now").put("water", JSONArray("[1450,2000]")) }.toString()
        assertEquals("the new tap is on top, the old is not counted twice", 1700.0, now(after).water!!.v, 0.0)
    }
    @Test fun tapsAfterMidnight() { val t = Taps(null); t.add(Taps.water(250, 1, DAY)); assertEquals(250.0, Glimpse(sample("2026-12-25"), t.shown, DAY).water!!.v, 0.0); assertEquals(250.0, Glimpse(null, t.shown, DAY).water!!.v, 0.0) }
    @Test fun odd() { val t = Taps("rubbish"); assertFalse(t.add(JSONObject("""{"k":"water","ml":0,"date":"2026-12-26"}"""))); assertFalse(t.add(JSONObject("""{"k":"habit","date":"2026-12-26"}"""))); assertFalse(t.add(JSONObject("""{"k":"boom","date":"2026-12-26"}"""))); assertTrue(t.shown.isEmpty()) }
    @Test fun watch() {
        val own = listOf(Taps.water(250, 1, DAY).put("u", "a")); val phone = Taps(null); val s = sample()
        assertEquals(1450.0, Post.open(Post.pack(s, phone), own, DAY).water!!.v, 0.0)
        assertTrue(phone.add(own[0])); assertFalse("the same tap sent again", phone.add(own[0])); val p = Post.pack(s, phone)
        assertEquals("counted once when the phone has it", 1450.0, Post.open(p, own, DAY).water!!.v, 0.0); assertTrue(Post.unseen(p, own).isEmpty()); assertFalse(phone.take().contains("\"u\""))
        assertTrue(Post.open(null, emptyList(), DAY).empty)
    }
    @Test fun pictures() { val s = """{"v":2,"pics":{"map":"abc"},"now":{"date":"2026-12-26"}}"""; assertEquals("abc", Glimpse.map(s)); assertFalse(Glimpse.plain(s).contains("abc")); assertNull(Glimpse.map("{}")); assertEquals("", Glimpse.map("""{"pics":{"map":null}}""")) }
    /** Food added on the watch counts at once, is taken back in a pair, and marks a planned meal eaten. */
    @Test fun ate() {
        val s = """{"v":2,"now":{"date":"$DAY","kcal":[600,2000],"prot":[30,140],"meals":[{"slot":"l","slotName":"Lunch","name":"Wrap","i":"e:l:w","v":[500,30,40,10]}],"foods":[{"i":"f:1","n":"Oats","v":[200,8,30,4],"m":"b"},{"i":"d:2026-12-24:b","n":"Breakfast again","v":[400,20,50,9],"m":"b"},{"i":"f:2","n":"Soup","v":[100,2,12,4],"m":"l"}],"lately":{"from":"${DAY.minusDays(13)}","kcal":[1,2,3,4,5,6,7,8,9,10,11,12,13,600]},"vit":[{"k":"rhr","n":"Resting heart rate","u":"bpm","v":60,"d":"$DAY","p":[55,60],"lo":52,"hi":57}]}}"""
        val b = Glimpse(s, today = DAY).foods[0]; val t = Taps(null); for (x in listOf(Taps.eat(b, 1.5, "b", at = 5, date = DAY), Taps.eat(b, 1.0, "b", at = 6, date = DAY), Taps.eat(b, 1.0, "b", true, 6, DAY), Taps.eat(Bite("e:l:w", "Wrap", "", listOf(500, 30, 40, 10), "l"), 1.0, "l", at = 7, date = DAY), Taps.did(Act("swimming", "Swim", 30, 1.0), 1800, 1.5, 0, at = 8, date = DAY), Taps.say("two eggs", "b", 9, DAY))) assertTrue(t.add(x))
        val g = Glimpse(s, t.shown, DAY); assertEquals(1400.0, g.kcal!!.v, 0.0); assertEquals(72.0, g.prot!!.v, 0.0); assertTrue(g.meals[0].done); assertEquals("1.5 km", g.did[0].about); assertEquals(listOf(8.0, 9.0, 10.0, 11.0, 12.0, 13.0, 1400.0), g.lately("kcal")); assertNull(g.lately("steps"))
        assertEquals(listOf("d:2026-12-24:b", "f:1", "f:2"), g.bites("b").map { it.id }); assertEquals(listOf("f:2", "f:1"), g.bites("l").map { it.id }); assertEquals(1, g.vitals[0].side); assertEquals("60 bpm", g.vitals[0].said)
        for (x in listOf("""{"k":"eat","id":"","at":1}""", """{"k":"did","id":"x","s":5,"at":1}""", """{"k":"say","t":" "}""")) assertFalse(x, t.add(JSONObject(x)))
        assertEquals(3000.0, Glimpse(s, today = DAY, walked = 3000).steps!!.v, 0.0); assertTrue(Glimpse(s, today = DAY.plusDays(20)).vitals.isEmpty())
    }
    @Test fun scan() { val j = scans(sortedMapOf("2026-12-22" to JSONObject("""{"kg":70,"bmr":1600}"""), "2026-12-24" to JSONObject("""{"fat":18.2,"bmr":1650,"kg":70}"""))); assertEquals(1, j.length()); assertEquals(1650, j.getJSONArray(0).getJSONObject(1).getInt("bmr")) }
    @Test fun glass() { assertEquals(250, Glimpse(sample()).glass); for ((v, ml) in listOf("330" to 330, "0" to 250, "null" to 250, "\"x\"" to 250, "9000" to 250)) assertEquals(ml, Glimpse("""{"v":2,"now":{"date":"2026-12-25","glass":$v}}""", today = DAY).glass) }
    @Test fun words() { assertEquals("6 h 30 min", hours(6.5)); assertEquals("6h 05", mins(365, true)); assertEquals("1.25", litres(1250.0)); assertEquals("2", litres(2000.0)); assertEquals("70", 70.0.one()); assertEquals("down 0.6 kg", moved(-0.6)); assertEquals("no change", moved(0.0)) }
}
