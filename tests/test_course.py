import tempfile
import unittest
from linggua.db import db, initialize, seed_course_words, storage_context
from linggua.contracts import Attempt, FolderRemoval
from linggua.features.library import library
from linggua.features.library_business import remove_folder_transaction
from linggua.features.words_business import review_transaction


class CourseWordTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(storage_context(self.enterContext(tempfile.TemporaryDirectory())))
        initialize()

    def test_starters_and_level_words_begin_outside_the_review_queue(self):
        words = library()["words"]
        unseen = [w for w in words if not w["due"]]
        self.assertEqual(len(unseen),451)
        self.assertEqual(len(set(w["deck"] for w in unseen)),7)
        for word in unseen:
            self.assertIn(word["normalized"],word["examples"][0]["sentence"].lower())
        self.assertEqual(len([w for w in words if w["due"]]),3)
        first = unseen[0]
        self.assertTrue(review_transaction(first["id"],Attempt(answer=first["term"]))["correct"])
        initialize()
        self.assertEqual(len([w for w in library()["words"] if w["due"]]),4)

    def test_existing_cards_preserved_and_removed_decks_stay_removed(self):
        deck = "A1 · 日常使用"
        with db() as c:
            c.execute("DELETE FROM setting WHERE key='course_words_v1'")
            c.execute("DELETE FROM word WHERE deck=? AND term!='coffee'",(deck,))
            c.execute("UPDATE word SET meaning='自定义' WHERE deck=?",(deck,))
            before = c.execute("SELECT * FROM word WHERE deck=?",(deck,)).fetchone()
            seed_course_words(c)
            self.assertEqual(before,c.execute("SELECT * FROM word WHERE id=?",(before["id"],)).fetchone())
            c.execute("UPDATE word SET due='2030-01-01',step=3 WHERE deck='我的单词' AND term='coffee'")
        remove_folder_transaction("word",deck,FolderRemoval(move_to="我的单词"))
        initialize()
        data = library()
        self.assertFalse(any(f["name"]==deck for f in data["folders"]))
        coffee = next(w for w in data["words"] if w["term"]=="coffee")
        self.assertEqual((coffee["step"],coffee["due"]),(3,"2030-01-01"))
        self.assertIn("自定义",coffee["meaning"])
