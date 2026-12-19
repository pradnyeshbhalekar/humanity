def test_helplines(client):
    response = client.get("/api/helplines")
    assert response.status_code == 200
    helplines = response.get_json()["helplines"]
    assert [h["name"] for h in helplines] == [
        "Tele-MANAS (Govt. of India)",
        "Vandrevala Foundation",
        "AASRA",
        "iCALL (TISS, Mumbai)",
        "SNEHA (Chennai)",
        "Sumaitri (Delhi)",
        "Childline",
        "Emergency",
    ]
    for helpline in helplines:
        assert list(helpline) == ["name", "numbers", "hours", "description"]
        assert helpline["numbers"]
        for number in helpline["numbers"]:
            assert list(number) == ["display", "tel"]
            assert number["tel"].lstrip("+").isdigit()

    tele_manas = helplines[0]
    assert tele_manas["numbers"] == [
        {"display": "14416", "tel": "14416"},
        {"display": "1-800-891-4416", "tel": "18008914416"},
    ]
    assert (tele_manas["hours"], tele_manas["description"]) == ("24x7", "Free")
    aasra = helplines[2]
    assert aasra["numbers"][1] == {"display": "022 2754 6669", "tel": "+912227546669"}
    assert aasra["description"] is None
    assert helplines[3]["hours"] == "Mon to Sat, 8am to 9pm"
    assert helplines[4]["hours"] is None
    assert helplines[6]["description"] == "For children below 18"
    assert helplines[7] == {
        "name": "Emergency",
        "numbers": [{"display": "112", "tel": "112"}],
        "hours": "24x7",
        "description": "For immediate danger",
    }
